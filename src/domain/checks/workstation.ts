import type { Box2 } from '../geometry/box'
import type { Rotation } from '../model'
import { workstationToRoom } from '../scene/frame'
import type { LocalPart, Scene, SceneWorkstation } from '../scene/types'
import { round } from './labels'
import {
  BLOCKING_HEIGHT,
  CHAIR_PULLOUT_PASS,
  CHAIR_PULLOUT_WARN,
  KNEE_CLEARANCE,
  LEGROOM_PASS,
  LEGROOM_WARN,
  OVERHANG_WARN,
  UNDER_DESK_GAP,
} from './thresholds'
import { statusAtLeast, type CheckResult } from './types'

const UNDER_ROLES = new Set(['leg', 'tower', 'mini', 'laptop', 'under-desk'])
const EPS = 1e-6

export interface LegroomSpan {
  from: number
  to: number
  left: LocalPart | null
  right: LocalPart | null
}

function underside(ws: SceneWorkstation): number {
  return ws.desk.minTopZ - ws.desk.thickness
}

function isUnder(ws: SceneWorkstation, p: LocalPart): boolean {
  return UNDER_ROLES.has(p.role) && p.box.z < underside(ws) && p.box.y < ws.desk.depth
}

/** The free stretch of desk width at the chair (or the widest one), between legs and everything standing under the desk. */
export function legroomSpan(ws: SceneWorkstation): LegroomSpan {
  const blockers = ws.parts.filter((p) => isUnder(ws, p)).sort((a, b) => a.box.x - b.box.x)
  const spans: LegroomSpan[] = []
  let cursor = 0
  let left: LocalPart | null = null
  for (const b of blockers) {
    if (b.box.x > cursor) {
      spans.push({ from: cursor, to: b.box.x, left, right: b })
    }
    if (b.box.x + b.box.w >= cursor) {
      cursor = b.box.x + b.box.w
      left = b
    }
  }
  if (cursor < ws.desk.width) {
    spans.push({ from: cursor, to: ws.desk.width, left, right: null })
  }
  if (ws.chair) {
    const centre = ws.chair.x + ws.chair.w / 2
    const at = spans.find((s) => s.from - EPS <= centre && centre <= s.to + EPS)
    return at ?? { from: centre, to: centre, left: null, right: null }
  }
  const widest = spans.reduce<LegroomSpan | null>((best, s) => (!best || s.to - s.from > best.to - best.from ? s : best), null)
  return widest ?? { from: 0, to: 0, left: null, right: null }
}

function sideName(p: LocalPart | null, end: string): string {
  if (!p) {
    return `the ${end} end of the desk`
  }
  return p.role === 'leg' ? `the ${p.label.toLowerCase()}` : p.label
}

function legroomCheck(ws: SceneWorkstation): CheckResult {
  const span = legroomSpan(ws)
  const value = round(Math.max(0, span.to - span.from), 1)
  const message =
    value > 0
      ? `${value} cm free between ${sideName(span.left, 'left')} and ${sideName(span.right, 'right')}.`
      : 'Something under the desk stands right where your legs go.'
  return {
    id: `legroom:${ws.id}`,
    title: `${ws.label}: legroom`,
    status: statusAtLeast(value, LEGROOM_PASS, LEGROOM_WARN),
    value,
    unit: 'cm',
    threshold: `${LEGROOM_PASS} cm or more`,
    message,
    involves: [ws.id, ...[span.left, span.right].filter((p): p is LocalPart => p !== null && p.role !== 'leg').map((p) => p.id)],
  }
}

function underDeskChecks(ws: SceneWorkstation): CheckResult[] {
  const ceiling = underside(ws)
  return ws.parts
    .filter((p) => isUnder(ws, p) && p.role !== 'leg')
    .map((p) => {
      const gap = round(ceiling - (p.box.z + p.box.h), 1)
      const status = gap >= UNDER_DESK_GAP ? 'pass' : gap >= 0 ? 'warn' : 'fail'
      const message =
        gap < 0
          ? `${p.label} is ${round(-gap, 1)} cm taller than the space under the desk.`
          : `${p.label} leaves ${gap} cm below the desk underside.`
      return {
        id: `under-desk:${ws.id}:${p.id}`,
        title: `${p.label} fits under the desk`,
        status,
        value: gap,
        unit: 'cm',
        threshold: `${UNDER_DESK_GAP} cm or more`,
        message,
        involves: [ws.id, p.id],
      }
    })
}

function kneeCheck(ws: SceneWorkstation): CheckResult {
  const value = round(underside(ws), 1)
  const ok = value >= KNEE_CLEARANCE
  return {
    id: `knee:${ws.id}`,
    title: `${ws.label}: knee clearance`,
    status: ok ? 'pass' : 'warn',
    value,
    unit: 'cm',
    threshold: `${KNEE_CLEARANCE} cm or more`,
    message: ok
      ? `The desk underside is ${value} cm from the floor at its lowest.`
      : `At its lowest the desk underside is ${value} cm from the floor; knees may touch it.`,
    involves: [ws.id],
  }
}

function monitorChecks(ws: SceneWorkstation): CheckResult[] {
  if (ws.monitors.length === 0) {
    return []
  }
  const left = Math.max(0, -Math.min(...ws.monitors.map((m) => m.panel.x)))
  const right = Math.max(0, Math.max(...ws.monitors.map((m) => m.panel.x + m.panel.w)) - ws.desk.width)
  const overhang = round(Math.max(left, right), 1)
  const side = left >= right ? 'left' : 'right'
  const results: CheckResult[] = [
    {
      id: `monitor-fit:${ws.id}`,
      title: `${ws.label}: monitors fit the desk width`,
      status: overhang <= 0 ? 'pass' : overhang <= OVERHANG_WARN ? 'warn' : 'fail',
      value: overhang,
      unit: 'cm',
      threshold: 'no overhang',
      message:
        overhang > 0
          ? `The monitors overhang the ${side} end of the desk by ${overhang} cm.`
          : 'The monitors sit within the desk width.',
      involves: [ws.id],
    },
  ]
  const stands = ws.parts.filter((p) => p.role === 'monitor-stand')
  if (stands.length > 0) {
    const deepest = round(Math.max(...stands.map((p) => p.box.y + p.box.d)), 1)
    const fits = deepest <= ws.desk.depth
    results.push({
      id: `monitor-depth:${ws.id}`,
      title: `${ws.label}: monitor stands fit the desk depth`,
      status: fits ? 'pass' : 'fail',
      value: deepest,
      unit: 'cm',
      threshold: `within ${round(ws.desk.depth, 1)} cm`,
      message: fits
        ? `The deepest stand base needs ${deepest} cm of the ${round(ws.desk.depth, 1)} cm desk.`
        : `A stand base needs ${deepest} cm but the desk is ${round(ws.desk.depth, 1)} cm deep.`,
      involves: [ws.id],
    })
  }
  return results
}

/** Distance from the desk front edge, toward the user, to the near face of `b`; null if `b` is beside or behind it. */
function aheadDistance(rotation: Rotation, front: Box2, b: Box2): number | null {
  const across = rotation === 0 || rotation === 180
  const lo = across ? front.x : front.y
  const hi = across ? front.x + front.w : front.y + front.d
  const blo = across ? b.x : b.y
  const bhi = across ? b.x + b.w : b.y + b.d
  if (Math.min(hi, bhi) - Math.max(lo, blo) <= EPS) {
    return null
  }
  const gap = {
    0: b.y - front.y,
    90: front.x - (b.x + b.w),
    180: front.y - (b.y + b.d),
    270: b.x - front.x,
  }[rotation]
  return gap >= -EPS ? Math.max(0, gap) : null
}

function wallDistance(scene: Scene, rotation: Rotation, front: Box2): number {
  return { 0: scene.room.depth - front.y, 90: front.x, 180: front.y, 270: scene.room.width - front.x }[rotation]
}

function chairPulloutCheck(scene: Scene, ws: SceneWorkstation): CheckResult | null {
  if (!ws.chair) {
    return null
  }
  const front = workstationToRoom(ws, { x: ws.chair.x, y: ws.desk.depth, z: 0, w: ws.chair.w, d: 0, h: 0 })
  let free = wallDistance(scene, ws.rotation, front)
  let blocker: string | null = null
  for (const b of scene.boxes) {
    if (b.workstationId === ws.id || b.role === 'rug' || b.box.z >= BLOCKING_HEIGHT) {
      continue
    }
    const d = aheadDistance(ws.rotation, front, b.box)
    if (d !== null && d < free) {
      free = d
      blocker = b.sourceId
    }
  }
  const value = round(free, 1)
  const what = blocker ? (scene.boxes.find((b) => b.sourceId === blocker)?.label ?? 'something') : 'the wall'
  return {
    id: `chair-pullout:${ws.id}`,
    title: `${ws.label}: room to pull out the chair`,
    status: statusAtLeast(value, CHAIR_PULLOUT_PASS, CHAIR_PULLOUT_WARN),
    value,
    unit: 'cm',
    threshold: `${CHAIR_PULLOUT_PASS} cm or more`,
    message: `${value} cm from the desk edge to ${what} behind the chair.`,
    involves: blocker ? [ws.id, blocker] : [ws.id],
  }
}

export function workstationChecks(scene: Scene): CheckResult[] {
  return scene.workstations.flatMap((ws) => {
    const pullout = chairPulloutCheck(scene, ws)
    return [legroomCheck(ws), ...underDeskChecks(ws), kneeCheck(ws), ...monitorChecks(ws), ...(pullout ? [pullout] : [])]
  })
}
