import { describe, expect, it } from 'vitest'
import { buildClearance, widestPath } from './grid'

const room = { width: 100, depth: 100, height: 250 }

describe('clearance grid', () => {
  it('measures distance to the nearest obstacle from each cell centre', () => {
    const g = buildClearance(room, { boxes: [{ x: 0, y: 0, w: 50, d: 100 }], segments: [] }, 10)
    expect(g.clearance[0]).toBe(0)
    expect(g.clearance[5]).toBeCloseTo(5)
  })

  it('finds the widest route around a pinch point', () => {
    const boxes = [
      { x: 0, y: 40, w: 40, d: 20 },
      { x: 60, y: 40, w: 40, d: 20 },
    ]
    const g = buildClearance(room, { boxes, segments: [] }, 5)
    const r = widestPath(g, { x: 50, y: 10 }, { x: 50, y: 90 })
    expect(r?.width).toBeCloseTo(15, 0)
    expect(r?.bottleneck.y).toBeGreaterThanOrEqual(40)
    expect(r?.bottleneck.y).toBeLessThanOrEqual(60)
  })

  it('stops at the edge of a goal region without counting its narrow cells', () => {
    const bed = { x: 0, y: 0, w: 100, d: 40 }
    const g = buildClearance(room, { boxes: [bed], segments: [] }, 5)
    const r = widestPath(g, { x: 50, y: 90 }, { x: 0, y: 40, w: 100, d: 30 })
    expect(r?.width).toBeGreaterThan(55)
  })

  it('returns null when the goal cannot be reached', () => {
    const g = buildClearance(room, { boxes: [{ x: 0, y: 40, w: 100, d: 20 }], segments: [] }, 5)
    expect(widestPath(g, { x: 50, y: 10 }, { x: 50, y: 90 })).toBeNull()
  })
})
