import type { Room, Vec2 } from '../model'
import { pointBoxDistance, pointSegmentDistance } from './box'
import { roomBounds } from '../walls'
import { pointInPolygon, roomPolygon } from './polygon'
import { pointInQuad, pointQuadDistance, quadBounds, type Quad } from './shape'

export interface ClearanceGrid {
  /** The corner of the room's bounds where cell 0 starts. */
  origin: Vec2
  cols: number
  rows: number
  cell: number
  /** Distance (cm) from each cell centre to the nearest obstacle; 0 = blocked. */
  clearance: Float32Array
  /** Index in `Obstacles.shapes` of that nearest obstacle; -1 for a segment or none. */
  nearest: Int32Array
  /** Distance (cm) to the nearest obstacle other than `nearest`. */
  second: Float32Array
}

export interface Obstacles {
  shapes: Quad[]
  segments: [Vec2, Vec2][]
}

function isStraight(q: Quad): boolean {
  return q.every((p, i) => {
    const n = q[(i + 1) % 4]!
    return p.x === n.x || p.y === n.y
  })
}

export function buildClearance(room: Room, obstacles: Obstacles, cell: number): ClearanceGrid {
  const bounds = roomBounds(room)
  const cols = Math.max(1, Math.ceil(bounds.w / cell))
  const rows = Math.max(1, Math.ceil(bounds.d / cell))
  const clearance = new Float32Array(cols * rows)
  const nearest = new Int32Array(cols * rows).fill(-1)
  const second = new Float32Array(cols * rows)
  const shapes = obstacles.shapes.map((s) => ({ s, bounds: quadBounds(s), straight: isStraight(s) }))
  const { segments } = obstacles
  const floor = roomPolygon(room)
  const open = Math.max(bounds.w, bounds.d)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = { x: bounds.x + (c + 0.5) * cell, y: bounds.y + (r + 0.5) * cell }
      if (!pointInPolygon(p, floor)) {
        continue
      }
      let best = Infinity
      let next = Infinity
      let owner = -1
      // Plain loops: this runs for every obstacle in every cell, where an iterator or a closure costs more than the sums.
      for (let i = 0; i < shapes.length + segments.length; i++) {
        let distance: number
        if (i < shapes.length) {
          const { s, bounds: box, straight } = shapes[i]!
          // The straight box is never farther than the shape it holds, so it can rule a shape out.
          distance = pointBoxDistance(p, box)
          if (distance < next && !straight) {
            distance = pointQuadDistance(p, s)
          }
        } else {
          const segment = segments[i - shapes.length]!
          distance = pointSegmentDistance(p, segment[0], segment[1])
        }
        if (distance < best) {
          next = best
          best = distance
          owner = i < shapes.length ? i : -1
        } else if (distance < next) {
          next = distance
        }
      }
      const idx = r * cols + c
      clearance[idx] = best === Infinity ? open : best
      second[idx] = next === Infinity ? open : next
      nearest[idx] = owner
    }
  }
  return { origin: { x: bounds.x, y: bounds.y }, cols, rows, cell, clearance, nearest, second }
}

function cellIndex(grid: ClearanceGrid, p: Vec2): number | null {
  const c = Math.floor((p.x - grid.origin.x) / grid.cell)
  const r = Math.floor((p.y - grid.origin.y) / grid.cell)
  if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) {
    return null
  }
  return r * grid.cols + c
}

/** Max-heap of cells by bottleneck width. Two number arrays, as a pair object per step is most of the cost. */
class MaxHeap {
  private widths: number[] = []
  private cells: number[] = []

  get size(): number {
    return this.cells.length
  }

  get topWidth(): number {
    return this.widths[0]!
  }

  push(width: number, cell: number): void {
    const { widths, cells } = this
    let i = cells.length
    widths.push(width)
    cells.push(cell)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (widths[parent]! >= width) {
        break
      }
      widths[i] = widths[parent]!
      cells[i] = cells[parent]!
      i = parent
    }
    widths[i] = width
    cells[i] = cell
  }

  /** The widest cell; the heap must not be empty. */
  pop(): number {
    const { widths, cells } = this
    const top = cells[0]!
    const width = widths.pop()!
    const cell = cells.pop()!
    const size = cells.length
    if (size === 0) {
      return top
    }
    let i = 0
    for (;;) {
      const l = 2 * i + 1
      const r = l + 1
      let m = l
      if (r < size && widths[r]! > widths[l]!) {
        m = r
      }
      if (l >= size || widths[m]! <= width) {
        break
      }
      widths[i] = widths[m]!
      cells[i] = cells[m]!
      i = m
    }
    widths[i] = width
    cells[i] = cell
    return top
  }
}

function cellCentre(grid: ClearanceGrid, idx: number): Vec2 {
  return {
    x: grid.origin.x + ((idx % grid.cols) + 0.5) * grid.cell,
    y: grid.origin.y + (Math.floor(idx / grid.cols) + 0.5) * grid.cell,
  }
}

/** 1 for each cell whose centre lies in the region. */
function regionCells(grid: ClearanceGrid, region: Quad): Uint8Array {
  const cells = new Uint8Array(grid.cols * grid.rows)
  const b = quadBounds(region)
  const { x: ox, y: oy } = grid.origin
  const c0 = Math.max(0, Math.floor((b.x - ox) / grid.cell))
  const c1 = Math.min(grid.cols - 1, Math.floor((b.x + b.w - ox) / grid.cell))
  const r0 = Math.max(0, Math.floor((b.y - oy) / grid.cell))
  const r1 = Math.min(grid.rows - 1, Math.floor((b.y + b.d - oy) / grid.cell))
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const idx = r * grid.cols + c
      if (pointInQuad(cellCentre(grid, idx), region)) {
        cells[idx] = 1
      }
    }
  }
  return cells
}

/**
 * Maximin path: the route whose narrowest point is as wide as possible. Width = 2 × clearance.
 * A region goal is reached on entering it, and its own (often narrow) cells don't count.
 * `beside` is the shape being walked up to: it only narrows the route together with something
 * else, as the gap between the two. The region's cells do count then.
 */
export function widestPath(grid: ClearanceGrid, from: Vec2, to: Vec2 | Quad, beside?: number): { width: number; bottleneck: Vec2 } | null {
  const region = Array.isArray(to) ? (to as Quad) : null
  const start = cellIndex(grid, from)
  const goalCell = region ? null : cellIndex(grid, to as Vec2)
  if (start === null || (!region && goalCell === null)) {
    return null
  }
  const inRegion = region ? regionCells(grid, region) : null
  const isGoal = (idx: number): boolean => (inRegion ? inRegion[idx] === 1 : idx === goalCell)
  const { cols, rows, clearance, nearest, second } = grid
  // Rounded to 32 bits like `best`, or a cell could look like an improvement on itself forever.
  const space = (idx: number): number => {
    const own = clearance[idx] ?? 0
    return own > 0 && beside !== undefined && nearest[idx] === beside ? Math.fround((own + (second[idx] ?? 0)) / 2) : own
  }
  const freeEntry = region !== null && beside === undefined
  const best = new Float32Array(cols * rows).fill(-1)
  const via = new Int32Array(cols * rows).fill(-1)
  const startClear = space(start)
  if (startClear <= 0) {
    return null
  }
  best[start] = startClear
  const heap = new MaxHeap()
  heap.push(startClear, start)
  let goal = -1
  while (heap.size > 0) {
    const width = heap.topWidth
    const idx = heap.pop()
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
        if (best[n]! >= width) {
          continue
        }
        const own = space(n)
        const w = freeEntry && isGoal(n) ? (own > 0 ? width : 0) : Math.min(width, own)
        if (w > 0 && w > (best[n] ?? -1)) {
          best[n] = w
          via[n] = idx
          heap.push(w, n)
        }
      }
    }
  }
  const reached = goal === -1 ? -1 : (best[goal] ?? -1)
  if (reached <= 0) {
    return null
  }
  let narrowest = freeEntry ? (via[goal] ?? start) : goal
  for (let i = narrowest; i !== -1; i = via[i] ?? -1) {
    if (space(i) < space(narrowest)) {
      narrowest = i
    }
  }
  return { width: 2 * reached, bottleneck: cellCentre(grid, narrowest) }
}
