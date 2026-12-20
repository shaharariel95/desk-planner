import type { CheckResult, CheckStatus } from './checks/types'
import { ELEVATION_DEPTH, elevationOf, type ElevationOpening } from './elevation'
import type { Box2 } from './geometry/box'
import { quadSize } from './geometry/shape'
import type { Wall } from './model'
import type { Scene, SceneBox, SceneWorkstation } from './scene/types'
import { formatLength, localizeLengths, type Units } from './units'
import { roomBounds, wallName } from './walls'

const STATUS_WORD: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Warning', fail: 'Fail' }

function mountedWall(scene: Scene, b: SceneBox): Wall {
  const { x, y, w, d } = b.box
  const room = roomBounds(scene.room)
  if (y <= 0) {
    return 'back'
  }
  if (x + w >= room.w) {
    return 'right'
  }
  if (y + d >= room.d) {
    return 'front'
  }
  return 'left'
}

function sizePair(a: number, b: number, units: Units): string {
  const first = units === 'cm' ? `${Math.round(a)}` : formatLength(a, units)
  return `${first} by ${formatLength(b, units)}`
}

function describeBox(scene: Scene, b: SceneBox, units: Units): string {
  const len = (cm: number): string => formatLength(cm, units)
  const { w, d, z } = b.box
  if (b.role === 'wall-item' || b.role === 'wall-feature') {
    const wall = mountedWall(scene, b)
    const along = wall === 'back' || wall === 'front' ? w : d
    return `${b.label} on the ${wall} wall, ${len(along)} wide, bottom edge at ${len(z)}.`
  }
  const size = quadSize(b.shape)
  return `${b.label}, ${sizePair(size.w, size.d, units)}${turnedPart(b.angle)}, ${placeOf(scene, b.box, units)}.`
}

function turnedPart(angle: number): string {
  return angle === 0 ? '' : `, turned ${angle}°`
}

function placeOf(scene: Scene, box: Box2, units: Units): string {
  const { x, y, w, d } = box
  const room = roomBounds(scene.room)
  const left = x
  const right = room.w - x - w
  const back = y
  const front = room.d - y - d
  const place = (gap: number, wall: string): string => (gap <= 0 ? `against the ${wall} wall` : `${formatLength(gap, units)} from the ${wall} wall`)
  const depthPart = back <= front ? place(back, 'back') : place(front, 'front')
  const widthPart = left <= right ? place(left, 'left') : place(right, 'right')
  return `${depthPart}, ${widthPart}`
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function describeWorkstation(scene: Scene, ws: SceneWorkstation, units: Units): string {
  const place = placeOf(scene, ws.footprint, units)
  const under = { left: 0, right: 0 }
  let onDesk = 0
  for (const p of ws.parts) {
    if (p.role !== 'tower' && p.role !== 'mini' && p.role !== 'laptop') {
      continue
    }
    if (p.box.z > 0) {
      onDesk++
    } else if (p.box.x + p.box.w / 2 < ws.desk.width / 2) {
      under.left++
    } else {
      under.right++
    }
  }
  const computers = [
    under.left > 0 ? `${plural(under.left, 'computer')} under the left end` : '',
    under.right > 0 ? `${plural(under.right, 'computer')} under the right end` : '',
    onDesk > 0 ? `${onDesk} on the desk` : '',
  ].filter((s) => s !== '')
  const parts = [plural(ws.monitors.length, 'monitor'), computers.length > 0 ? computers.join(', ') : 'no computers']
  return `${ws.label}: desk ${sizePair(ws.desk.width, ws.desk.depth, units)}${turnedPart(ws.rotation)}, ${place}; ${parts.join('; ')}.`
}

export function describeLayout(scene: Scene, checks: CheckResult[], units: Units): string[] {
  const len = (cm: number): string => formatLength(cm, units)
  const { room } = scene
  const bounds = roomBounds(room)
  const lines = [`Room: ${sizePair(bounds.w, bounds.d, units)}, ceiling ${len(room.height)}.`]
  for (const door of scene.doors) {
    const way = door.swing === 'in' ? 'opening into the room' : 'opening outward'
    lines.push(`Door on the ${door.wall} wall, ${len(door.width)} wide, ${way}.`)
  }
  for (const w of scene.windows) {
    lines.push(`Window on the ${w.wall} wall, ${len(Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y))} wide, sill at ${len(w.sill)}.`)
  }
  for (const p of scene.passages) {
    lines.push(`Open doorway on the ${p.wall} wall, ${len(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y))} wide.`)
  }
  for (const b of scene.boxes) {
    if (b.workstationId === undefined) {
      lines.push(describeBox(scene, b, units))
    }
  }
  for (const ws of scene.workstations) {
    lines.push(describeWorkstation(scene, ws, units))
  }
  for (const c of checks) {
    lines.push(`${STATUS_WORD[c.status]}: ${c.title}. ${localizeLengths(c.message, units)}`)
  }
  return lines
}

function heightRange(bottom: number, top: number, units: Units): string {
  const first = units === 'cm' ? `${Math.round(bottom)}` : formatLength(bottom, units)
  return `${first} to ${formatLength(top, units)}`
}

function describeOpening(o: ElevationOpening, units: Units): string {
  const len = (cm: number): string => formatLength(cm, units)
  if (o.kind === 'door') {
    return `Door ${len(o.w)} wide, hinged on the ${o.hinge ?? 'left'}.`
  }
  if (o.kind === 'window') {
    return `Window ${len(o.w)} wide, sill at ${len(o.z)}.`
  }
  return `Open doorway ${len(o.w)} wide.`
}

export function describeElevation(scene: Scene, wall: Wall, units: Units): string {
  const e = elevationOf(scene, wall)
  const parts = [`${wallName(scene.room, wall)} elevation: ${sizePair(e.length, e.height, units)}.`, ...e.openings.map((o) => describeOpening(o, units))]
  const spans = new Map<string, { label: string; bottom: number; top: number }>()
  for (const f of e.faces) {
    const label = scene.workstations.find((ws) => ws.id === f.sourceId)?.label ?? f.label
    const seen = spans.get(f.sourceId)
    spans.set(f.sourceId, {
      label: seen?.label ?? label,
      bottom: Math.min(seen?.bottom ?? f.z, f.z),
      top: Math.max(seen?.top ?? f.z + f.h, f.z + f.h),
    })
  }
  if (spans.size === 0) {
    parts.push(`Nothing stands within ${formatLength(ELEVATION_DEPTH, units)} of the wall.`)
  } else {
    const items = [...spans.values()].map((s) => `${s.label}, ${heightRange(s.bottom, s.top, units)} high`)
    parts.push(`In front of the wall: ${items.join('; ')}.`)
  }
  return parts.join(' ')
}
