import { describe, expect, it } from 'vitest'
import { quadBounds, quadCentre, quadOfBox, turnedBounds, turnedRect } from './shape'

describe('turned shapes', () => {
  it('turns a rectangle about its bounds centre', () => {
    const b = turnedBounds(120, 60, 90)
    expect(b).toEqual({ w: 60, d: 120 })
    expect(turnedRect({ x: 10, y: 20, ...b }, 120, 60, 90)).toEqual([
      { x: 70, y: 20 },
      { x: 70, y: 140 },
      { x: 10, y: 140 },
      { x: 10, y: 20 },
    ])
  })

  it('swaps width and depth at 90 and 270', () => {
    expect(turnedBounds(140, 200, 90)).toEqual({ w: 200, d: 140 })
    expect(turnedBounds(140, 200, 270)).toEqual({ w: 200, d: 140 })
    expect(turnedBounds(140, 200, 180)).toEqual({ w: 140, d: 200 })
  })

  it('gives the bounding box at 30°', () => {
    const b = turnedBounds(120, 60, 30)
    expect(b.w).toBeCloseTo(133.92, 2)
    expect(b.d).toBeCloseTo(111.96, 2)
  })

  it('round-trips a turned rectangle through its bounds and centre', () => {
    const b = { x: 100, y: 100, ...turnedBounds(120, 60, 30) }
    const q = turnedRect(b, 120, 60, 30)
    const back = quadBounds(q)
    expect(back.x).toBeCloseTo(b.x, 9)
    expect(back.y).toBeCloseTo(b.y, 9)
    expect(back.w).toBeCloseTo(b.w, 9)
    expect(back.d).toBeCloseTo(b.d, 9)
    expect(quadCentre(q).x).toBeCloseTo(166.96, 2)
    expect(quadCentre(q).y).toBeCloseTo(155.98, 2)
  })

  it('gives a straight box its four corners, back-left first', () => {
    expect(quadOfBox({ x: 1, y: 2, w: 3, d: 4 })).toEqual([
      { x: 1, y: 2 },
      { x: 4, y: 2 },
      { x: 4, y: 6 },
      { x: 1, y: 6 },
    ])
  })
})
