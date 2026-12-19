import { describe, expect, it } from 'vitest'
import { resolveScene } from '../scene/resolveScene'
import { corridorRoom, testItem } from './testLayouts'
import { walkwayChecks } from './walkway'

const bed = testItem({ id: 'bed', kind: 'bed-single', label: 'Single bed', x: 50, y: 0, w: 200, d: 90, h: 50 })

describe('walkway', () => {
  it('finds the 70 cm gap between two wardrobes as the bottleneck', () => {
    const layout = corridorRoom([
      bed,
      testItem({ id: 'w1', x: 0, y: 160, w: 115, d: 60, h: 200 }),
      testItem({ id: 'w2', x: 185, y: 160, w: 115, d: 60, h: 200 }),
    ])
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.value).toBeGreaterThanOrEqual(65)
    expect(r?.value).toBeLessThanOrEqual(75)
    expect(r?.status).toBe('warn')
    expect(r?.message).toContain('Single bed')
  })

  it('fails with no path when the target is walled off', () => {
    const layout = corridorRoom([bed, testItem({ id: 'wall', x: 0, y: 150, w: 300, d: 60, h: 200 })])
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.status).toBe('fail')
    expect(r?.value).toBe(0)
    expect(r?.message).toContain('No path')
  })

  it('does not route through the bed to reach its far side', () => {
    const layout = corridorRoom([
      testItem({ id: 'bed', kind: 'bed-queen', label: 'Queen bed', x: 0, y: 0, w: 160, d: 200, h: 50 }),
      testItem({ id: 'w', x: 160, y: 150, w: 140, d: 60, h: 200 }),
    ])
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.status).toBe('fail')
    expect(r?.value).toBe(0)
  })

  it('has no results when there is nothing to walk to', () => {
    expect(walkwayChecks(resolveScene(corridorRoom([])))).toEqual([])
  })
})
