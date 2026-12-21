import { isValidRoom } from './geometry/polygon'
import type { Corner, FurnitureItem, Layout, Room, Vec2, Wall } from './model'
import { pointOnWall, roomWalls, wallFrame, wallInfo, wallLength } from './walls'

/** Something that hangs on a wall: an opening, a wall feature, or the mount of a wall item. */
interface Mount {
  wall: Wall
  offset: number
}

function fitToWall<T extends Mount & { width: number }>(room: Room, o: T): T {
  const length = wallLength(room, o.wall)
  const width = Math.min(o.width, length)
  const offset = Math.min(Math.max(0, o.offset), length - width)
  return width === o.width && offset === o.offset ? o : { ...o, width, offset }
}

function fitItem(room: Room, item: FurnitureItem): FurnitureItem {
  if (!item.wall) {
    return item
  }
  const offset = Math.min(Math.max(0, item.wall.offset), Math.max(0, wallLength(room, item.wall.wall) - item.w))
  return offset === item.wall.offset ? item : { ...item, wall: { ...item.wall, offset } }
}

/** Keeps every opening, wall feature and wall item within the length of its wall. */
export function fitOpenings(layout: Layout): Layout {
  return {
    ...layout,
    openings: layout.openings.map((o) => fitToWall(layout.room, o)),
    wallFeatures: layout.wallFeatures.map((f) => fitToWall(layout.room, f)),
    items: layout.items.map((i) => fitItem(layout.room, i)),
  }
}

/** Applies `move` to every mount in the layout. */
function remount(layout: Layout, move: (m: Mount) => Mount): Layout {
  return {
    ...layout,
    openings: layout.openings.map((o) => ({ ...o, ...move(o) })),
    wallFeatures: layout.wallFeatures.map((f) => ({ ...f, ...move(f) })),
    items: layout.items.map((i) => (i.wall ? { ...i, wall: { ...i.wall, ...move(i.wall) } } : i)),
  }
}

/** Where an opening, wall feature or wall item hangs, and how wide it is; null for anything else. */
export function mountOf(layout: Layout, id: string): (Mount & { width: number }) | null {
  const hung = [...layout.openings, ...layout.wallFeatures].find((m) => m.id === id)
  if (hung) {
    return { wall: hung.wall, offset: hung.offset, width: hung.width }
  }
  const item = layout.items.find((i) => i.id === id)
  return item?.wall ? { wall: item.wall.wall, offset: item.wall.offset, width: item.w } : null
}

/** Moves a mount along its wall to `offset`, kept within the wall. */
export function slideMount(layout: Layout, id: string, offset: number): Layout | null {
  if (!mountOf(layout, id)) {
    return null
  }
  return fitOpenings({
    ...layout,
    openings: layout.openings.map((o) => (o.id === id ? { ...o, offset } : o)),
    wallFeatures: layout.wallFeatures.map((f) => (f.id === id ? { ...f, offset } : f)),
    items: layout.items.map((i) => (i.id === id && i.wall ? { ...i, wall: { ...i.wall, offset } } : i)),
  })
}

function withCorners(layout: Layout, corners: Corner[]): Layout | null {
  const room = { ...layout.room, corners }
  return isValidRoom(room) ? fitOpenings({ ...layout, room }) : null
}

function indexOf(room: Room, id: string): number {
  return room.corners.findIndex((c) => c.id === id)
}

export function moveCorner(layout: Layout, id: string, to: Vec2): Layout | null {
  const i = indexOf(layout.room, id)
  if (i < 0) {
    return null
  }
  return withCorners(layout, layout.room.corners.map((c, j) => (j === i ? { ...c, x: to.x, y: to.y } : c)))
}

/** Puts the wall's end corner at `end`; the wall after it moves by the same amount. */
function moveWallEnd(layout: Layout, wall: Wall, end: Vec2): Layout | null {
  const { corners } = layout.room
  const n = corners.length
  const i = indexOf(layout.room, wall)
  const next = corners[(i + 1) % n]!
  const delta = { x: end.x - next.x, y: end.y - next.y }
  const moved = new Set([(i + 1) % n, (i + 2) % n])
  return withCorners(
    layout,
    corners.map((c, j) => (moved.has(j) ? { ...c, x: c.x + delta.x, y: c.y + delta.y } : c)),
  )
}

const PARALLEL = 1e-9

/** Where the line through `p` along `dir` meets the line through `q` along `along`; null when they are parallel. */
function meet(p: Vec2, dir: Vec2, q: Vec2, along: Vec2): Vec2 | null {
  const denom = dir.x * along.y - dir.y * along.x
  if (Math.abs(denom) < PARALLEL) {
    return null
  }
  const t = ((q.x - p.x) * along.y - (q.y - p.y) * along.x) / denom
  return { x: p.x + dir.x * t, y: p.y + dir.y * t }
}

/** Puts the wall on the line through `through`, in its own direction; its end corners slide along the walls either side. */
export function moveWall(layout: Layout, wall: Wall, through: Vec2): Layout | null {
  const walls = roomWalls(layout.room)
  const i = walls.findIndex((w) => w.id === wall)
  const w = walls[i]
  if (!w || !Number.isFinite(through.x) || !Number.isFinite(through.y)) {
    return null
  }
  const n = walls.length
  const prev = walls[(i - 1 + n) % n]!
  const next = walls[(i + 1) % n]!
  const shift = (through.x - w.start.x) * w.inward.x + (through.y - w.start.y) * w.inward.y
  const square = (p: Vec2): Vec2 => ({ x: p.x + w.inward.x * shift, y: p.y + w.inward.y * shift })
  const start = meet(through, w.dir, prev.start, prev.dir) ?? square(w.start)
  const end = meet(through, w.dir, next.start, next.dir) ?? square(w.end)
  const slid = (end.x - w.end.x) * next.dir.x + (end.y - w.end.y) * next.dir.y
  const kept = remount(layout, (m) => (m.wall === next.id ? { ...m, offset: m.offset - slid } : m))
  return withCorners(
    kept,
    layout.room.corners.map((c, j) => {
      if (j === i) {
        return { ...c, x: start.x, y: start.y }
      }
      if (j === (i + 1) % n) {
        return { ...c, x: end.x, y: end.y }
      }
      return c
    }),
  )
}

export function setWallLength(layout: Layout, wall: Wall, length: number): Layout | null {
  if (indexOf(layout.room, wall) < 0 || !Number.isFinite(length)) {
    return null
  }
  const { start, dir } = wallFrame(layout.room, wall)
  return moveWallEnd(layout, wall, { x: start.x + dir.x * length, y: start.y + dir.y * length })
}

/** The inside angle between the wall before and this one, in degrees (90 at a rectangle's corner). */
export function setCornerAngle(layout: Layout, wall: Wall, angle: number): Layout | null {
  const { corners } = layout.room
  const i = indexOf(layout.room, wall)
  if (i < 0 || !Number.isFinite(angle) || angle <= 0 || angle >= 360) {
    return null
  }
  const before = wallFrame(layout.room, corners[(i - 1 + corners.length) % corners.length]!.id)
  const { start, length } = wallInfo(layout.room, wall)
  const bearing = Math.atan2(before.dir.y, before.dir.x) + ((180 - angle) * Math.PI) / 180
  return moveWallEnd(layout, wall, { x: start.x + Math.cos(bearing) * length, y: start.y + Math.sin(bearing) * length })
}

function nextWallName(room: Room): string {
  const used = new Set(room.corners.map((c) => c.name))
  let n = 1
  while (used.has(`Wall ${n}`)) {
    n++
  }
  return `Wall ${n}`
}

/** A new corner at the wall's middle; what starts on the far half moves to the new wall. */
export function splitWall(layout: Layout, wall: Wall, newId: string): Layout | null {
  const i = indexOf(layout.room, wall)
  if (i < 0) {
    return null
  }
  const half = wallLength(layout.room, wall) / 2
  const mid = pointOnWall(layout.room, wall, half)
  const corners = [...layout.room.corners]
  corners.splice(i + 1, 0, { id: newId, name: nextWallName(layout.room), x: mid.x, y: mid.y })
  const moved = remount(layout, (m) => (m.wall === wall && m.offset >= half ? { wall: newId, offset: m.offset - half } : m))
  return withCorners(moved, corners)
}

/** Joins the walls either side of the corner under the earlier wall's id; what hung on the later one keeps its plan position. */
export function removeCorner(layout: Layout, id: string): Layout | null {
  const { corners } = layout.room
  const i = indexOf(layout.room, id)
  if (i < 0 || corners.length <= 3) {
    return null
  }
  const earlier = corners[(i - 1 + corners.length) % corners.length]!.id
  const room = { ...layout.room, corners: corners.filter((_, j) => j !== i) }
  if (!isValidRoom(room)) {
    return null
  }
  const joined = wallFrame(room, earlier)
  const moved = remount(layout, (m) => {
    if (m.wall !== id) {
      return m
    }
    const p = pointOnWall(layout.room, id, m.offset)
    return { wall: earlier, offset: (p.x - joined.start.x) * joined.dir.x + (p.y - joined.start.y) * joined.dir.y }
  })
  return fitOpenings({ ...moved, room })
}
