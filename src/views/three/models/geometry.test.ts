import { describe, expect, it } from 'vitest'
import { keyGrid, panelHoles, sofaSeats } from './geometry'

describe('sofaSeats', () => {
  it('splits a sofa into two or three seats', () => {
    expect(sofaSeats(164)).toBe(3)
    expect(sofaSeats(160)).toBe(2)
    expect(sofaSeats(120)).toBe(2)
  })
})

describe('keyGrid', () => {
  it('lays out keys with a space bar on the bottom row, inside the board', () => {
    const keys = keyGrid(40, 12, 15, 5)
    expect(keys.length).toBe(15 * 4 + 3 + 3 + 1)
    for (const k of keys) {
      expect(Math.abs(k.x) + k.w / 2).toBeLessThanOrEqual(20)
      expect(Math.abs(k.z) + k.d / 2).toBeLessThanOrEqual(6)
    }
    expect(Math.max(...keys.map((k) => k.w))).toBeGreaterThan(40 / 15 * 8)
  })

  it('lays out no keys on a board too small for them', () => {
    expect(keyGrid(2, 1, 15, 5)).toEqual([])
  })
})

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
