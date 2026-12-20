import type { Box2 } from './geometry/box'
import type { Room } from './model'
import { roomWalls } from './walls'

export interface SnapOptions {
  grid: 0 | 1 | 5
  edges: boolean
  tolerance?: number
}

const DEFAULT_TOLERANCE = 5
const EPS = 1e-9

function snapAxis(start: number, size: number, targets: number[], tolerance: number): number | null {
  let best: number | null = null
  let bestDelta = tolerance
  for (const t of targets) {
    for (const candidate of [t, t - size]) {
      const delta = Math.abs(candidate - start)
      if (delta <= bestDelta) {
        best = candidate
        bestDelta = delta
      }
    }
  }
  return best
}

function roundTo(value: number, grid: number): number {
  return Math.round(value / grid) * grid
}

export function snapPosition(moving: Box2, others: Box2[], room: Room, opts: SnapOptions): { x: number; y: number } {
  const tolerance = opts.tolerance ?? DEFAULT_TOLERANCE
  let x: number | null = null
  let y: number | null = null
  if (opts.edges) {
    const walls = roomWalls(room)
    const wallXs = walls.filter((w) => Math.abs(w.dir.x) < EPS).map((w) => w.start.x)
    const wallYs = walls.filter((w) => Math.abs(w.dir.y) < EPS).map((w) => w.start.y)
    x = snapAxis(moving.x, moving.w, [...wallXs, ...others.flatMap((o) => [o.x, o.x + o.w])], tolerance)
    y = snapAxis(moving.y, moving.d, [...wallYs, ...others.flatMap((o) => [o.y, o.y + o.d])], tolerance)
  }
  const fallback = (v: number): number => (opts.grid > 0 ? roundTo(v, opts.grid) : v)
  return { x: x ?? fallback(moving.x), y: y ?? fallback(moving.y) }
}
