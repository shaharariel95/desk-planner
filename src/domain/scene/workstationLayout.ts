import { resolveMonitorSpec } from '../../data/monitors'
import { cosDeg, sinDeg } from '../geometry/angle'
import type { Box3 } from '../geometry/box'
import { quadBounds, turnedRect, type Quad } from '../geometry/shape'
import type { Computer, MonitorSpec, Vec2, Workstation } from '../model'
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

/** A part's outline in the workstation's local frame, turned. */
export function partShape(p: Pick<LocalPart, 'box' | 'turn'>): Quad {
  return turnedRect(p.box, p.box.w, p.box.d, p.turn ?? 0)
}

interface Screen {
  w: number
  d: number
  /** How far the screen's front sits from the desk's back edge while it is straight. */
  plane: number
  angle: number
}

interface PlacedScreen {
  /** Middle of the screen's front edge. */
  front: Vec2
  turn: number
}

function seatOf(screens: { x: number; w: number }[], fallback: number): number {
  const mid = screens[Math.ceil(screens.length / 2) - 1]
  if (!mid) {
    return fallback
  }
  return screens.length % 2 === 0 ? mid.x + mid.w : mid.x + mid.w / 2
}

/** Straight screens stand in a row. Angled ones swing in towards the seat, each from the edge it shares with the one before. */
function arrangeScreens(screens: Screen[], centre: number): { placed: PlacedScreen[]; seat: number } {
  let x = centre - screens.reduce((sum, s) => sum + s.w, 0) / 2
  const row = screens.map((s) => {
    const at = { ...s, x }
    x += s.w
    return at
  })
  const first = row.findIndex((s) => s.angle === 0)
  const straight = row.filter((s) => s.angle === 0)
  const together = first !== -1 && row.slice(first, first + straight.length).every((s) => s.angle === 0)
  const hasMiddle = row.length % 2 === 1
  const seat = seatOf(together && !hasMiddle ? straight : row, centre)
  const placed: PlacedScreen[] = row.map((s) => ({ front: { x: s.x + s.w / 2, y: s.plane }, turn: 0 }))
  for (const side of [-1, 1] as const) {
    const outward = row
      .map((s, index) => ({ ...s, index, inner: side * ((side > 0 ? s.x : s.x + s.w) - seat), offset: side * (s.x + s.w / 2 - seat) }))
      .filter((s) => s.offset > 0.01)
    if (side < 0) {
      outward.reverse()
    }
    // `u` runs from the seat outwards, so both sides turn the same way here.
    let last: { front: { u: number; y: number }; back: { u: number; y: number }; angle: number } | null = null
    let neighbour = 0
    for (const s of outward) {
      if (s.angle === 0 && last === null) {
        neighbour = s.plane
        continue
      }
      const along = { u: cosDeg(s.angle), y: sinDeg(s.angle) }
      const back = { u: along.y * s.d, y: -along.u * s.d }
      let from = { u: s.inner, y: Math.max(s.plane, neighbour) }
      if (last !== null) {
        from = s.angle >= last.angle ? last.front : { u: last.back.u - back.u, y: last.back.y - back.y }
      }
      const to = { u: from.u + along.u * s.w, y: from.y + along.y * s.w }
      placed[s.index] = { front: { x: seat + side * (from.u + to.u) * 0.5, y: (from.y + to.y) / 2 }, turn: side * s.angle + 0 }
      last = { front: to, back: { u: to.u + back.u, y: to.y + back.y }, angle: s.angle }
    }
  }
  if (placed.every((p) => p.turn === 0)) {
    return { placed, seat }
  }
  const ends = placed.map((p, i) => quadBounds(partShape({ box: behind(p, screens[i]!.w, screens[i]!.d), turn: p.turn })))
  const left = Math.min(...ends.map((b) => b.x))
  const right = Math.max(...ends.map((b) => b.x + b.w))
  const shift = centre - (left + right) / 2
  return { placed: placed.map((p) => ({ ...p, front: { x: p.front.x + shift, y: p.front.y } })), seat: seat + shift }
}

/** The unturned box, `w` wide and `d` deep, whose front edge is centred on the screen's front once turned. */
function behind(p: PlacedScreen, w: number, d: number, z = 0, h = 0): Box3 {
  const cx = p.front.x + (sinDeg(p.turn) * d) / 2
  const cy = p.front.y - (cosDeg(p.turn) * d) / 2
  return box(cx - w / 2, cy - d / 2, z, w, d, h)
}

function placeMonitors(ws: Workstation, topZ: number): { monitors: SceneMonitor[]; parts: LocalPart[]; seat: number } {
  const specs = ws.monitors
    .map((m) => ({ m, spec: resolveMonitorSpec(m) }))
    .filter((x): x is { m: Workstation['monitors'][number]; spec: MonitorSpec } => x.spec !== null)
  const widthOf = (spec: MonitorSpec, portrait: boolean): number => (portrait ? spec.panelHeight : spec.width)
  const screens = specs.map(({ m, spec }) => ({
    w: widthOf(spec, m.orientation === 'portrait'),
    d: spec.depthNoStand,
    plane: m.mount === 'stand' ? (spec.stand ?? DEFAULT_STAND).baseD : ws.monitorGroup.setback,
    angle: m.angle ?? 0,
  }))
  const { placed, seat } = arrangeScreens(screens, ws.desk.width / 2 + ws.monitorGroup.centreOffset)
  const monitors: SceneMonitor[] = []
  const parts: LocalPart[] = []
  for (const [i, { m, spec }] of specs.entries()) {
    const at = placed[i]!
    const { w } = screens[i]!
    const h = m.orientation === 'portrait' ? spec.width : spec.panelHeight
    const onStand = m.mount === 'stand'
    const stand = onStand ? (spec.stand ?? DEFAULT_STAND) : null
    const bottom = stand ? topZ + Math.max(0, stand.minTop - h) : topZ + ARM_PANEL_LIFT
    const panel = behind(at, w, spec.depthNoStand, bottom, h)
    const turned = at.turn === 0 ? {} : { turn: at.turn }
    const kg = spec.weightNoStand + (stand ? stand.weight : 0)
    monitors.push({
      id: m.id,
      label: spec.label,
      diagonalIn: spec.diagonalIn,
      panel,
      turn: at.turn,
      mount: m.mount,
      stand: stand ? { minTop: stand.minTop, maxTop: stand.maxTop } : null,
      standAssumed: onStand && !spec.stand,
      kg,
      watts: spec.typicalWatts,
    })
    parts.push({ id: m.id, sourceId: ws.id, role: 'monitor-panel', label: spec.label, box: panel, ...turned, watts: spec.typicalWatts, kg: spec.weightNoStand })
    if (stand) {
      const baseW = Math.min(stand.baseW ?? DEFAULT_STAND.baseW, w)
      parts.push({
        id: `${m.id}:stand`,
        sourceId: ws.id,
        role: 'monitor-stand',
        label: `Stand of ${spec.label}`,
        box: behind(at, baseW, stand.baseD, topZ, Math.max(1, bottom - topZ)),
        ...turned,
        kg: stand.weight,
      })
    }
  }
  return { monitors, parts, seat: specs.length === 0 ? ws.desk.width / 2 : seat }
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

  const seat = ws.chair ? clearOfWing(ws, placed.seat, ws.chair.w) : placed.seat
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
    seat,
    chair,
  }
}
