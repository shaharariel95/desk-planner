import type { Vec2 } from '../../domain/model'
import { legroomSpan } from '../../domain/checks/workstation'
import { quadEdges, type Quad } from '../../domain/geometry/shape'
import { workstationToRoom } from '../../domain/scene/frame'
import type { Scene } from '../../domain/scene/types'
import { roomBounds } from '../../domain/walls'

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

export function dimensionLines(scene: Scene, selectedId: string | null): DimLine[] {
  const { w: width, d: depth } = roomBounds(scene.room)
  const lines: DimLine[] = [
    line({ x: 0, y: 0 }, { x: width, y: 0 }, ROOM_OFFSET),
    line({ x: 0, y: depth }, { x: 0, y: 0 }, ROOM_OFFSET),
  ]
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
  const toLeft = extreme(shape, (p) => p.x)
  const toRight = extreme(shape, (p) => -p.x)
  const toBack = extreme(shape, (p) => p.y)
  const toFront = extreme(shape, (p) => -p.y)
  const gaps: [Vec2, Vec2][] = [
    [{ x: 0, y: toLeft.y }, toLeft],
    [toRight, { x: width, y: toRight.y }],
    [{ x: toBack.x, y: 0 }, toBack],
    [toFront, { x: toFront.x, y: depth }],
  ]
  for (const [from, to] of gaps) {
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
