import { templateFor, wallItemZ } from '../../data/furniture'
import { FEATURE_DEFAULTS, OPENING_DEFAULTS } from '../../data/wallThings'
import { defaultWorkstation } from '../../data/workstation'
import { turnedBounds } from '../geometry/shape'
import type { FurnitureItem, Layout, Monitor, Opening, Rotation, Wall, Workstation } from '../model'
import { workstationSize } from '../workstation'
import { isRectangle, roomWalls, wallBearing, type WallInfo } from '../walls'
import { SPEC_VERSION, STANDING, type RoomSpec, type SpecDesk, type SpecItem, type SpecMonitor, type SpecPlace } from './roomSpec'

/** How far from a wall something may stand and still be written as against it. */
const NEAR_WALL = 30

const round = (n: number): number => Math.round(n * 10) / 10

type Spot = Pick<SpecPlace, 'wall' | 'at' | 'gap' | 'x' | 'y' | 'rotation'>

/** Sets each key whose value differs from its default; the spec leaves defaults out. */
function differing<T extends object>(values: T, defaults: Partial<T>): Partial<T> {
  const out: Partial<T> = {}
  for (const key of Object.keys(values) as (keyof T)[]) {
    if (values[key] !== undefined && values[key] !== defaults[key]) {
      out[key] = values[key]
    }
  }
  return out
}

/** Exports the layout as the short room spec an AI reads and writes, in centimetres. */
export function exportSpec(layout: Layout): RoomSpec {
  const { room } = layout
  const walls = roomWalls(room)
  const rect = isRectangle(room) && walls.map((w) => w.id).join() === 'back,right,front,left'
  const nameCount = new Map<string, number>()
  for (const w of walls) {
    nameCount.set(w.name, (nameCount.get(w.name) ?? 0) + 1)
  }
  const wallRef = (id: Wall): string => {
    const w = walls.find((x) => x.id === id)!
    if (rect) {
      return w.id
    }
    return nameCount.get(w.name) === 1 ? w.name : `Wall ${w.index + 1}`
  }

  const spot = (x: number, y: number, rotation: Rotation, w: number, d: number): Spot => {
    const b = turnedBounds(w, d, rotation)
    const c = { x: x + b.w / 2, y: y + b.d / 2 }
    const near = walls
      .filter((wall) => wallBearing(room, wall.id) === rotation)
      .map((wall) => ({ wall, gap: towards(wall, c, 'inward') - d / 2, at: towards(wall, c, 'dir') - w / 2 }))
      .filter((n) => n.gap >= -0.5 && n.gap <= NEAR_WALL && n.at >= -w && n.at <= n.wall.length)
      .sort((a, b) => a.gap - b.gap)[0]
    if (!near) {
      return rotation === 0 ? { x: round(c.x), y: round(c.y) } : { x: round(c.x), y: round(c.y), rotation }
    }
    const gap = round(near.gap)
    return gap > 0 ? { wall: wallRef(near.wall.id), at: round(near.at), gap } : { wall: wallRef(near.wall.id), at: round(near.at) }
  }

  const item = (it: FurnitureItem): SpecItem => {
    const t = templateFor(it.kind)
    const head: SpecItem = { id: it.id, kind: it.kind, ...differing({ label: it.label }, { label: t.label }) }
    // One size alone would be read as a round table's diameter.
    const oval = it.kind === 'round-table' && it.w !== it.d ? { w: it.w, d: it.d } : {}
    const size = { ...differing({ w: it.w, d: it.d, h: it.h }, t), ...oval, color: it.color }
    if (it.wall) {
      const z = it.wall.z === wallItemZ(t) ? {} : { z: it.wall.z }
      return { ...head, wall: wallRef(it.wall.wall), at: round(it.wall.offset), ...z, ...size }
    }
    return { ...head, ...spot(it.x, it.y, it.rotation, it.w, it.d), ...size }
  }

  const desk = (ws: Workstation, index: number): SpecDesk => {
    const base = defaultWorkstation(ws.id, { x: 0, y: 0 })
    const size = workstationSize(ws)
    const { x, y, rotation } = ws.placement
    const out: SpecDesk = {
      id: ws.id,
      ...differing({ label: ws.label }, { label: index === 0 ? 'Workstation' : `Workstation ${index + 1}` }),
      ...spot(x, y, rotation, size.w, size.d),
      ...differing({ width: ws.desk.width, depth: ws.desk.depth }, base.desk),
    }
    if (typeof ws.desk.height === 'number') {
      Object.assign(out, differing({ height: ws.desk.height }, { height: base.desk.height as number }))
    } else {
      const { min, max } = ws.desk.height
      out.standing = min === STANDING.min && max === STANDING.max ? true : { lowest: min, highest: max }
    }
    Object.assign(out, differing({ material: ws.desk.material, color: ws.desk.color }, base.desk))
    if (ws.monitors.length > 0) {
      out.monitors = ws.monitors.map(monitor)
    }
    if (ws.computers.length > 0) {
      out.computers = ws.computers.map((c) => c.kind)
    }
    if (ws.chair === null) {
      out.chair = false
    }
    return out
  }

  const opening = (o: Opening) => {
    const { kind: _kind, id, wall, offset, ...shape } = o
    return { id, wall: wallRef(wall), at: round(offset), ...differing(shape, OPENING_DEFAULTS[o.kind] as Partial<typeof shape>) }
  }
  const openings = (kind: Opening['kind']) => {
    const list = layout.openings.filter((o) => o.kind === kind).map(opening)
    return list.length > 0 ? list : undefined
  }

  const features = layout.wallFeatures
    .filter((f) => f.kind !== 'other')
    .map((f) => {
      const d = FEATURE_DEFAULTS[f.kind as keyof typeof FEATURE_DEFAULTS]
      const height = d.height === 'ceiling' ? room.height : d.height
      return { id: f.id, kind: f.kind as keyof typeof FEATURE_DEFAULTS, wall: wallRef(f.wall), at: round(f.offset), ...differing({ width: f.width, height: f.height, z: f.z }, { width: d.width, height, z: d.z }) }
    })

  const finish = { height: room.height, floor: room.floorColor, walls: room.wallColor }
  const spec: RoomSpec = {
    spec: SPEC_VERSION,
    name: layout.name,
    room: rect
      ? { width: walls[0]!.length, depth: walls[1]!.length, ...finish }
      : { corners: room.corners.map((c) => [c.x, c.y] as [number, number]), names: room.corners.map((c) => c.name), ...finish },
    doors: openings('door'),
    windows: openings('window'),
    doorways: openings('opening'),
    patios: openings('patio'),
    features: features.length > 0 ? features : undefined,
    items: layout.items.length > 0 ? layout.items.map(item) : undefined,
    desks: layout.workstations.length > 0 ? layout.workstations.map(desk) : undefined,
  }
  return JSON.parse(JSON.stringify(spec)) as RoomSpec
}

function towards(wall: WallInfo, p: { x: number; y: number }, axis: 'inward' | 'dir'): number {
  const v = wall[axis]
  return (p.x - wall.start.x) * v.x + (p.y - wall.start.y) * v.y
}

function monitor(m: Monitor): SpecMonitor {
  const extras = {
    ...(m.mount === 'arm' ? { arm: true } : {}),
    ...(m.orientation === 'portrait' ? { portrait: true } : {}),
    ...(m.angle ? { angle: m.angle } : {}),
  }
  const plain = Object.keys(extras).length === 0
  if (m.catalogueId) {
    return plain ? m.catalogueId : { model: m.catalogueId, ...extras }
  }
  const size = m.custom?.diagonalIn ?? 24
  return plain ? size : { size, ...extras }
}
