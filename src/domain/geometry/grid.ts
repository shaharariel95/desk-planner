import type { Room, Vec2 } from '../model'
import { pointBoxDistance, pointSegmentDistance, type Box2 } from './box'

export interface ClearanceGrid {
  cols: number
  rows: number
  cell: number
  /** Distance (cm) from each cell centre to the nearest obstacle; 0 = blocked. */
  clearance: Float32Array
}

export interface Obstacles {
  boxes: Box2[]
  segments: [Vec2, Vec2][]
}

export function buildClearance(room: Room, obstacles: Obstacles, cell: number): ClearanceGrid {
  const cols = Math.max(1, Math.ceil(room.width / cell))
  const rows = Math.max(1, Math.ceil(room.depth / cell))
  const clearance = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = { x: (c + 0.5) * cell, y: (r + 0.5) * cell }
      let best = Infinity
      for (const b of obstacles.boxes) {
        best = Math.min(best, pointBoxDistance(p, b))
      }
      for (const [a, b] of obstacles.segments) {
        best = Math.min(best, pointSegmentDistance(p, a, b))
      }
      clearance[r * cols + c] = best === Infinity ? Math.max(room.width, room.depth) : best
    }
  }
  return { cols, rows, cell, clearance }
}

function cellIndex(grid: ClearanceGrid, p: Vec2): number | null {
  const c = Math.floor(p.x / grid.cell)
  const r = Math.floor(p.y / grid.cell)
  if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) {
    return null
  }
  return r * grid.cols + c
}

/** Max-heap of [bottleneck, cell] pairs. */
class MaxHeap {
  private items: [number, number][] = []

  get size(): number {
    return this.items.length
  }

  push(item: [number, number]): void {
    const a = this.items
    a.push(item)
    let i = a.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      const p = a[parent]
      const cur = a[i]
      if (!p || !cur || p[0] >= cur[0]) {
        break
      }
      a[parent] = cur
      a[i] = p
      i = parent
    }
  }

  pop(): [number, number] | undefined {
    const a = this.items
    const top = a[0]
    const last = a.pop()
    if (a.length > 0 && last) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if ((a[l]?.[0] ?? -Infinity) > (a[m]?.[0] ?? -Infinity)) {
          m = l
        }
        if ((a[r]?.[0] ?? -Infinity) > (a[m]?.[0] ?? -Infinity)) {
          m = r
        }
        if (m === i) {
          break
        }
        const tmp = a[m] as [number, number]
        a[m] = a[i] as [number, number]
        a[i] = tmp
        i = m
      }
    }
    return top
  }
}

function cellCentre(grid: ClearanceGrid, idx: number): Vec2 {
  return { x: ((idx % grid.cols) + 0.5) * grid.cell, y: (Math.floor(idx / grid.cols) + 0.5) * grid.cell }
}

/**
 * Maximin path: the route whose narrowest point is as wide as possible. Width = 2 × clearance.
 * A box goal is reached on entering it, and its own (often narrow) cells don't count.
 */
export function widestPath(grid: ClearanceGrid, from: Vec2, to: Vec2 | Box2): { width: number; bottleneck: Vec2 } | null {
  const start = cellIndex(grid, from)
  const goalCell = 'w' in to ? null : cellIndex(grid, to)
  if (start === null || (!('w' in to) && goalCell === null)) {
    return null
  }
  const isGoal = (idx: number): boolean => {
    if (!('w' in to)) {
      return idx === goalCell
    }
    const c = cellCentre(grid, idx)
    return c.x >= to.x && c.x <= to.x + to.w && c.y >= to.y && c.y <= to.y + to.d
  }
  const { cols, rows, clearance } = grid
  const best = new Float32Array(cols * rows).fill(-1)
  const via = new Int32Array(cols * rows).fill(-1)
  const startClear = clearance[start] ?? 0
  if (startClear <= 0) {
    return null
  }
  best[start] = startClear
  const heap = new MaxHeap()
  heap.push([startClear, start])
  let goal = -1
  while (heap.size > 0) {
    const [width, idx] = heap.pop() as [number, number]
    if (width < (best[idx] ?? -1)) {
      continue
    }
    if (isGoal(idx)) {
      goal = idx
      break
    }
    const r = Math.floor(idx / cols)
    const c = idx % cols
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr
        const nc = c + dc
        if ((dr === 0 && dc === 0) || nr < 0 || nc < 0 || nr >= rows || nc >= cols) {
          continue
        }
        const n = nr * cols + nc
        const own = clearance[n] ?? 0
        const w = 'w' in to && isGoal(n) ? (own > 0 ? width : 0) : Math.min(width, own)
        if (w > 0 && w > (best[n] ?? -1)) {
          best[n] = w
          via[n] = idx
          heap.push([w, n])
        }
      }
    }
  }
  const reached = goal === -1 ? -1 : (best[goal] ?? -1)
  if (reached <= 0) {
    return null
  }
  const boxGoal = 'w' in to
  let narrowest = boxGoal ? (via[goal] ?? start) : goal
  for (let i = narrowest; i !== -1; i = via[i] ?? -1) {
    if ((clearance[i] ?? 0) < (clearance[narrowest] ?? 0)) {
      narrowest = i
    }
  }
  return { width: 2 * reached, bottleneck: cellCentre(grid, narrowest) }
}
