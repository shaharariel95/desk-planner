import { describe, expect, it } from 'vitest'
import { bookRow, drawerCount, keyGrid, panelHoles, pillowCount, radiatorColumns, shelfCount, sofaSeats, wardrobeDoors } from './geometry'

describe('storage fronts', () => {
  it('divides a bookshelf into a compartment about every 35 cm', () => {
    expect(shelfCount(168)).toBe(5)
    expect(shelfCount(79)).toBe(2)
    expect(shelfCount(10)).toBe(1)
  })

  it('gives a drawer front about every 18 cm of height', () => {
    expect(radiatorColumns(100)).toBe(16)
    expect(radiatorColumns(4)).toBe(1)
    expect(drawerCount(58)).toBe(3)
    expect(drawerCount(28)).toBe(2)
    expect(drawerCount(5)).toBe(1)
  })

  it('gives a bed two pillows from 120 cm wide', () => {
    expect(pillowCount(120)).toBe(2)
    expect(pillowCount(119)).toBe(1)
  })

  it('gives a wardrobe two doors from 60 cm wide', () => {
    expect(wardrobeDoors(60)).toBe(2)
    expect(wardrobeDoors(59)).toBe(1)
  })

  it('packs books of mixed widths edge to edge, cutting the last to fit', () => {
    const books = bookRow(20)
    expect(books[0]).toEqual({ x: 0, w: 3 })
    expect(new Set(books.map((b) => b.w)).size).toBeGreaterThan(1)
    const last = books[books.length - 1]!
    expect(last.x + last.w).toBeCloseTo(20, 9)
    expect(bookRow(0.5)).toEqual([])
  })
})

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
