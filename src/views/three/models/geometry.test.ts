import { describe, expect, it } from 'vitest'
import { panelHoles } from './geometry'

describe('panelHoles', () => {
  it('fills a panel leg with round holes kept 8 cm in from every edge', () => {
    const holes = panelHoles(60, 70)
    expect(holes.length).toBe(3 * 4)
    for (const h of holes) {
      expect(Math.abs(h.x) + h.r).toBeLessThanOrEqual(30 - 8)
      expect(h.y - h.r).toBeGreaterThanOrEqual(8)
      expect(h.y + h.r).toBeLessThanOrEqual(70 - 8)
    }
  })

  it('cuts no holes in a leg too small for one', () => {
    expect(panelHoles(15, 15)).toEqual([])
    expect(panelHoles(60, 20)).toEqual([])
  })
})
