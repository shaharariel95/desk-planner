import { resolveMonitorSpec } from '../../data/monitors'
import type { Box3 } from '../geometry/box'
import type { Computer, MonitorSpec, Workstation } from '../model'
import { deskHeightRange } from '../workstation'
import type { LocalPart, SceneMonitor, SceneWorkstation, WorkstationRole } from './types'

export const TOWER_GAP_FROM_LEG = 2
export const TOWER_GAP = 2
export const CABLE_GAP_FROM_BACK = 10
/** Used for a custom monitor on its stand when no stand figures were entered; flagged as assumed. */
export const DEFAULT_STAND = { baseW: 25, baseD: 20, minTop: 40, maxTop: 52, weight: 2 }
/** Gap between the desk front edge and the chair's front edge. */
export const CHAIR_GAP = 5
/** Panel bottom above the desk top for a monitor on an arm, before the user adjusts it. */
export const ARM_PANEL_LIFT = 10
/** Gap between the desk front edge and the keyboard. */
export const KEYBOARD_EDGE_GAP = 10
/** Gap between the keyboard's right end and the mouse. */
export const MOUSE_GAP = 8
export const OPEN_LAPTOP = { w: 33, d: 23, h: 2 }

type Layout = Omit<SceneWorkstation, 'footprint' | 'shape'>

interface Packing {
  left: number
  right: number
}

function box(x: number, y: number, z: number, w: number, d: number, h: number): Box3 {
  return { x, y, z, w, d, h }
}

function underRole(kind: Computer['kind']): WorkstationRole {
  return kind === 'mini' ? 'mini' : kind === 'laptop' ? 'laptop' : 'tower'
}

function laptopBox(c: Computer, width: number, depth: number, topZ: number): Box3 {
  const right = c.place === 'desk-right'
  if (c.laptopMode === 'closed-vertical') {
    const w = c.h + 1
    return box(right ? width - w : 0, 0, topZ, w, c.w, c.d)
  }
  return box(right ? width - OPEN_LAPTOP.w : 0, depth - OPEN_LAPTOP.d, topZ, OPEN_LAPTOP.w, OPEN_LAPTOP.d, OPEN_LAPTOP.h)
}

function placeMonitors(ws: Workstation, topZ: number): { monitors: SceneMonitor[]; parts: LocalPart[] } {
  const specs = ws.monitors
    .map((m) => ({ m, spec: resolveMonitorSpec(m) }))
    .filter((x): x is { m: Workstation['monitors'][number]; spec: MonitorSpec } => x.spec !== null)
  const widthOf = (spec: MonitorSpec, portrait: boolean): number => (portrait ? spec.panelHeight : spec.width)
  const group = specs.reduce((sum, { m, spec }) => sum + widthOf(spec, m.orientation === 'portrait'), 0)
  let x = ws.desk.width / 2 + ws.monitorGroup.centreOffset - group / 2
  const monitors: SceneMonitor[] = []
  const parts: LocalPart[] = []
  for (const { m, spec } of specs) {
    const portrait = m.orientation === 'portrait'
    const w = widthOf(spec, portrait)
    const h = portrait ? spec.width : spec.panelHeight
    const onStand = m.mount === 'stand'
    const stand = onStand ? (spec.stand ?? DEFAULT_STAND) : null
    const plane = stand ? stand.baseD : ws.monitorGroup.setback
    const bottom = stand ? topZ + Math.max(0, stand.minTop - h) : topZ + ARM_PANEL_LIFT
    const panel = box(x, plane - spec.depthNoStand, bottom, w, spec.depthNoStand, h)
    const kg = spec.weightNoStand + (stand ? stand.weight : 0)
    monitors.push({
      id: m.id,
      label: spec.label,
      diagonalIn: spec.diagonalIn,
      panel,
      mount: m.mount,
      stand: stand ? { minTop: stand.minTop, maxTop: stand.maxTop } : null,
      standAssumed: onStand && !spec.stand,
      kg,
      watts: spec.typicalWatts,
    })
    parts.push({ id: m.id, sourceId: ws.id, role: 'monitor-panel', label: spec.label, box: panel, watts: spec.typicalWatts, kg: spec.weightNoStand })
    if (stand) {
      const baseW = Math.min(stand.baseW ?? DEFAULT_STAND.baseW, w)
      parts.push({
        id: `${m.id}:stand`,
        sourceId: ws.id,
        role: 'monitor-stand',
        label: `Stand of ${spec.label}`,
        box: box(x + (w - baseW) / 2, 0, topZ, baseW, stand.baseD, Math.max(1, bottom - topZ)),
        kg: stand.weight,
      })
    }
    x += w
  }
  return { monitors, parts }
}

function chairCentre(ws: Workstation, monitors: SceneMonitor[]): number {
  const n = monitors.length
  if (n === 0) {
    return ws.desk.width / 2
  }
  if (n % 2 === 0) {
    const left = monitors[n / 2 - 1]
    return left ? left.panel.x + left.panel.w : ws.desk.width / 2
  }
  const mid = monitors[(n - 1) / 2]
  return mid ? mid.panel.x + mid.panel.w / 2 : ws.desk.width / 2
}

function clearOfWing(ws: Workstation, cx: number, chairW: number): number {
  const { desk } = ws
  if (desk.shape !== 'L' || !desk.wing || desk.wing.length <= desk.depth) {
    return cx
  }
  if (desk.wing.side === 'left') {
    return Math.max(cx, desk.wing.depth + chairW / 2)
  }
  return Math.min(cx, desk.width - desk.wing.depth - chairW / 2)
}

export function layoutWorkstation(ws: Workstation): Layout {
  const { desk } = ws
  const range = deskHeightRange(ws)
  const topZ = range.min
  const underside = topZ - desk.thickness
  const legs = desk.legs
  const legDepth = Math.min(legs.depth, Math.max(1, desk.depth - legs.offsetFromBack))
  const leftLegX = legs.insetFromEnds
  const rightLegX = desk.width - legs.insetFromEnds - legs.width
  const parts: LocalPart[] = [
    { id: `${ws.id}:desk`, sourceId: ws.id, role: 'desk-top', label: 'Desk', box: box(0, 0, underside, desk.width, desk.depth, desk.thickness) },
    { id: `${ws.id}:leg-l`, sourceId: ws.id, role: 'leg', label: 'Left leg', box: box(leftLegX, legs.offsetFromBack, 0, legs.width, legDepth, underside) },
    { id: `${ws.id}:leg-r`, sourceId: ws.id, role: 'leg', label: 'Right leg', box: box(rightLegX, legs.offsetFromBack, 0, legs.width, legDepth, underside) },
  ]

  if (desk.shape === 'L' && desk.wing && desk.wing.length > desk.depth) {
    const { wing } = desk
    const wx = wing.side === 'left' ? 0 : desk.width - wing.depth
    parts.push({ id: `${ws.id}:wing`, sourceId: ws.id, role: 'desk-top', label: 'Desk wing', box: box(wx, desk.depth, underside, wing.depth, wing.length - desk.depth, desk.thickness) })
    const lx = wing.side === 'left' ? legs.insetFromEnds : desk.width - legs.insetFromEnds - legs.width
    const ly = Math.max(desk.depth, wing.length - legs.insetFromEnds - legs.width)
    parts.push({ id: `${ws.id}:leg-wing`, sourceId: ws.id, role: 'leg', label: 'Wing leg', box: box(lx, ly, 0, legs.width, legs.width, underside) })
  }

  const cursor: Packing = { left: leftLegX + legs.width + TOWER_GAP_FROM_LEG, right: rightLegX - TOWER_GAP_FROM_LEG }
  const pack = (side: 'left' | 'right', w: number): number => {
    const raw = side === 'left' ? cursor.left : cursor.right - w
    if (side === 'left') {
      cursor.left += w + TOWER_GAP
    } else {
      cursor.right -= w + TOWER_GAP
    }
    return Math.min(Math.max(0, raw), Math.max(0, desk.width - w))
  }

  for (const c of ws.computers) {
    const role = underRole(c.kind)
    if (c.place === 'under-left' || c.place === 'under-right') {
      const x = pack(c.place === 'under-left' ? 'left' : 'right', c.w)
      parts.push({ id: c.id, sourceId: ws.id, role, label: c.label, box: box(x, CABLE_GAP_FROM_BACK, 0, c.w, c.d, c.h), watts: c.watts })
    } else if (c.kind === 'laptop') {
      parts.push({ id: c.id, sourceId: ws.id, role, label: c.label, box: laptopBox(c, desk.width, desk.depth, topZ), watts: c.watts, kg: 2 })
    } else {
      const x = c.place === 'desk-right' ? desk.width - c.w : 0
      parts.push({ id: c.id, sourceId: ws.id, role, label: c.label, box: box(x, 0, topZ, c.w, c.d, c.h), watts: c.watts })
    }
  }
  for (const u of ws.underDesk) {
    const x = pack(u.side, u.w)
    parts.push({ id: u.id, sourceId: ws.id, role: 'under-desk', label: u.label, box: box(x, CABLE_GAP_FROM_BACK, 0, u.w, u.d, u.h) })
  }

  const placed = placeMonitors(ws, topZ)
  parts.push(...placed.parts)

  const seat = ws.chair ? clearOfWing(ws, chairCentre(ws, placed.monitors), ws.chair.w) : chairCentre(ws, placed.monitors)
  const alongDesk = (x: number, w: number): number => Math.min(Math.max(0, x), Math.max(0, desk.width - w))
  const onDesk = parts.filter((p) => p.box.z === topZ && (p.role === 'laptop' || p.role === 'tower' || p.role === 'mini'))
  const mouseAt = (x: number, y: number, m: { w: number; d: number; h: number }): Box3 => {
    const inTheWay = onDesk.filter((p) => p.box.x + p.box.w > x && p.box.y < y + m.d && y < p.box.y + p.box.d)
    const stop = Math.min(desk.width, ...inTheWay.map((p) => p.box.x))
    return box(Math.max(0, Math.min(alongDesk(x, m.w), stop - m.w)), y, topZ, m.w, m.d, m.h)
  }
  if (ws.keyboard) {
    const kb = ws.keyboard
    const kx = alongDesk(seat - kb.w / 2, kb.w)
    const ky = Math.max(0, desk.depth - KEYBOARD_EDGE_GAP - kb.d)
    parts.push({ id: `${ws.id}:keyboard`, sourceId: ws.id, role: 'keyboard', label: 'Keyboard', box: box(kx, ky, topZ, kb.w, kb.d, kb.h) })
    if (ws.mouse) {
      const m = ws.mouse
      parts.push({ id: `${ws.id}:mouse`, sourceId: ws.id, role: 'mouse', label: 'Mouse', box: mouseAt(kx + kb.w + MOUSE_GAP, ky + (kb.d - m.d) / 2, m) })
    }
  } else if (ws.mouse) {
    const m = ws.mouse
    parts.push({ id: `${ws.id}:mouse`, sourceId: ws.id, role: 'mouse', label: 'Mouse', box: mouseAt(seat + MOUSE_GAP, Math.max(0, desk.depth - KEYBOARD_EDGE_GAP - m.d), m) })
  }

  let chair: Box3 | null = null
  if (ws.chair) {
    chair = box(seat - ws.chair.w / 2, desk.depth + CHAIR_GAP, 0, ws.chair.w, ws.chair.d, ws.chair.seatHeight)
    parts.push({ id: `${ws.id}:chair`, sourceId: ws.id, role: 'chair', label: 'Chair', box: chair })
  }

  return {
    id: ws.id,
    label: ws.label,
    rotation: ws.placement.rotation,
    desk: {
      width: desk.width,
      depth: desk.depth,
      thickness: desk.thickness,
      topZ,
      minTopZ: range.min,
      maxTopZ: range.max,
      material: desk.material,
      shape: desk.shape,
      legs: { type: legs.type, pattern: legs.pattern ?? 'solid' },
    },
    parts,
    supports: [leftLegX + legs.width / 2, rightLegX + legs.width / 2],
    monitors: placed.monitors,
    chair,
  }
}
