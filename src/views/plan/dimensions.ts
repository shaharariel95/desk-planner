import type { Room, Vec2, Wall } from '../../domain/model'
import { legroomSpan } from '../../domain/checks/workstation'
import { quadEdges, type Quad } from '../../domain/geometry/shape'
import { workstationToRoom } from '../../domain/scene/frame'
import type { Scene } from '../../domain/scene/types'
import { isRectangle, roomBounds, roomWalls } from '../../domain/walls'

/** A dimension from `from` to `to`, drawn `offset` cm to the left of that direction. */
export interface DimLine {
  from: Vec2
  to: Vec2
  offset: number
  label: number
}

const ROOM_OFFSET = 22
const ITEM_OFFSET = 9
const LEGROOM_LINE_INSET = 8

function line(from: Vec2, to: Vec2, offset: number): DimLine {
  const label = Math.round(Math.hypot(to.x - from.x, to.y - from.y) * 10) / 10
  return { from, to, offset, label }
}

/** The corner nearest a wall, or the middle of the side when a whole side faces it squarely. */
function extreme(shape: Quad, key: (p: Vec2) => number): Vec2 {
  const least = Math.min(...shape.map(key))
  const nearest = shape.filter((p) => key(p) - least < 1e-9)
  return {
    x: nearest.reduce((s, p) => s + p.x, 0) / nearest.length,
    y: nearest.reduce((s, p) => s + p.y, 0) / nearest.length,
  }
}

/** Square lines to the four sides of a rectangle, from the item's nearest corner or side to each. */
function rectGaps(room: Room, shape: Quad): [Vec2, Vec2][] {
  const { x, y, w, d } = roomBounds(room)
  const toLeft = extreme(shape, (p) => p.x)
  const toRight = extreme(shape, (p) => -p.x)
  const toBack = extreme(shape, (p) => p.y)
  const toFront = extreme(shape, (p) => -p.y)
  return [
    [{ x, y: toLeft.y }, toLeft],
    [toRight, { x: x + w, y: toRight.y }],
    [{ x: toBack.x, y }, toBack],
    [toFront, { x: toFront.x, y: y + d }],
  ]
}

const NEAREST_WALLS = 2

/** Square lines to the two nearest walls the item faces within their length. */
function outlineGaps(room: Room, shape: Quad): [Vec2, Vec2][] {
  const gaps = roomWalls(room).flatMap((wall) => {
    const depth = (p: Vec2): number => (p.x - wall.start.x) * wall.inward.x + (p.y - wall.start.y) * wall.inward.y
    const p = extreme(shape, depth)
    const gap = depth(p)
    const foot = { x: p.x - wall.inward.x * gap, y: p.y - wall.inward.y * gap }
    const along = (foot.x - wall.start.x) * wall.dir.x + (foot.y - wall.start.y) * wall.dir.y
    return gap >= 0 && along >= 0 && along <= wall.length ? [{ gap, line: [foot, p] as [Vec2, Vec2] }] : []
  })
  return gaps
    .sort((a, b) => a.gap - b.gap)
    .slice(0, NEAREST_WALLS)
    .map((g) => g.line)
}

/** What else is picked on the plan besides `selectedId`. */
export interface DimFocus {
  wall?: Wall | null
  mount?: { wall: Wall; offset: number; width: number } | null
}

const samePoint = (a: Vec2, b: Vec2): boolean => a.x === b.x && a.y === b.y

export function dimensionLines(scene: Scene, selectedId: string | null, focus: DimFocus = {}): DimLine[] {
  const { room } = scene
  const rect = isRectangle(room)
  const bounds = roomBounds(room)
  const lines: DimLine[] = rect
    ? [
        line({ x: bounds.x, y: bounds.y }, { x: bounds.x + bounds.w, y: bounds.y }, ROOM_OFFSET),
        line({ x: bounds.x, y: bounds.y + bounds.d }, { x: bounds.x, y: bounds.y }, ROOM_OFFSET),
      ]
    : roomWalls(room).map((w) => line(w.start, w.end, ROOM_OFFSET))
  const picked = roomWalls(room).find((w) => w.id === focus.wall)
  if (picked && !lines.some((l) => samePoint(l.from, picked.start) && samePoint(l.to, picked.end))) {
    lines.push(line(picked.start, picked.end, ROOM_OFFSET))
  }
  const mount = focus.mount
  const on = roomWalls(room).find((w) => w.id === mount?.wall)
  if (mount && on) {
    const at = (offset: number): Vec2 => ({ x: on.start.x + on.dir.x * offset, y: on.start.y + on.dir.y * offset })
    const gaps = [line(on.start, at(mount.offset), -ITEM_OFFSET), line(at(mount.offset + mount.width), on.end, -ITEM_OFFSET)]
    lines.push(...gaps.filter((g) => g.label >= 1))
  }
  const ws = scene.workstations.find((s) => s.id === selectedId)
  const shape = ws ? ws.shape : scene.boxes.find((b) => b.sourceId === selectedId)?.shape
  if (!shape) {
    return lines
  }
  const edges = quadEdges(shape)
  const midpoint = ([a, b]: [Vec2, Vec2]): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const topAt = edges.reduce((best, e, i) => (midpoint(e).y < midpoint(edges[best]!).y ? i : best), 0)
  const top = edges[topAt]!
  const before = edges[(topAt + 3) % 4]!
  const after = edges[(topAt + 1) % 4]!
  const left = midpoint(before).x <= midpoint(after).x ? before : after
  lines.push(line(top[0], top[1], ITEM_OFFSET), line(left[0], left[1], ITEM_OFFSET))
  for (const [from, to] of rect ? rectGaps(room, shape) : outlineGaps(room, shape)) {
    const gap = line(from, to, 0)
    if (gap.label > 0) {
      lines.push(gap)
    }
  }
  if (ws) {
    const span = legroomSpan(ws)
    if (span.to > span.from) {
      const y = ws.desk.depth - LEGROOM_LINE_INSET
      const a = workstationToRoom(ws, { x: span.from, y, z: 0, w: 0, d: 0, h: 0 })
      const b = workstationToRoom(ws, { x: span.to, y, z: 0, w: 0, d: 0, h: 0 })
      lines.push(line({ x: a.x, y: a.y }, { x: b.x, y: b.y }, 0))
    }
  }
  return lines
}
