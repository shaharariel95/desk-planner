import { describe, expect, it } from 'vitest'
import { rectRoom } from '../walls'
import { buildClearance, widestPath } from './grid'
import { quadOfBox, turnedBounds, turnedRect } from './shape'

const room = rectRoom(100, 100, 250)

describe('clearance grid', () => {
  it('measures distance to the nearest obstacle from each cell centre', () => {
    const g = buildClearance(room, { shapes: [quadOfBox({ x: 0, y: 0, w: 50, d: 100 })], segments: [] }, 10)
    expect(g.clearance[0]).toBe(0)
    expect(g.clearance[5]).toBeCloseTo(5)
  })

  it('finds the widest route around a pinch point', () => {
    const shapes = [quadOfBox({ x: 0, y: 40, w: 40, d: 20 }), quadOfBox({ x: 60, y: 40, w: 40, d: 20 })]
    const g = buildClearance(room, { shapes, segments: [] }, 5)
    const r = widestPath(g, { x: 50, y: 10 }, { x: 50, y: 90 })
    expect(r?.width).toBeCloseTo(15, 0)
    expect(r?.bottleneck.y).toBeGreaterThanOrEqual(40)
    expect(r?.bottleneck.y).toBeLessThanOrEqual(60)
  })

  it('stops at the edge of a goal region without counting its narrow cells', () => {
    const bed = quadOfBox({ x: 0, y: 0, w: 100, d: 40 })
    const g = buildClearance(room, { shapes: [bed], segments: [] }, 5)
    const r = widestPath(g, { x: 50, y: 90 }, quadOfBox({ x: 0, y: 40, w: 100, d: 30 }))
    expect(r?.width).toBeGreaterThan(55)
  })

  it('returns null when the goal cannot be reached', () => {
    const g = buildClearance(room, { shapes: [quadOfBox({ x: 0, y: 40, w: 100, d: 20 })], segments: [] }, 5)
    expect(widestPath(g, { x: 50, y: 10 }, { x: 50, y: 90 })).toBeNull()
  })

  it('blocks walkway cells under a 30° desk but not the corners of its straight box', () => {
    const bounds = { x: 10, y: 10, ...turnedBounds(60, 30, 30) }
    const desk = turnedRect(bounds, 60, 30, 30)
    const g = buildClearance(room, { shapes: [desk], segments: [] }, 5)
    const at = (x: number, y: number) => g.clearance[Math.floor(y / 5) * g.cols + Math.floor(x / 5)]!
    expect(at(bounds.x + bounds.w / 2, bounds.y + bounds.d / 2)).toBe(0)
    expect(at(bounds.x + 1, bounds.y + 1)).toBeGreaterThan(0)
  })
})
