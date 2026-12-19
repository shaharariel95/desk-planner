import { describe, expect, it } from 'vitest'
import { overlap2, rotatedFootprint, segmentBoxDistance } from './box'

describe('overlap2', () => {
  it('treats touching boxes as not overlapping', () => {
    expect(overlap2({ x: 97, y: 0, w: 40, d: 38 }, { x: 137, y: 0, w: 137, d: 60 })).toBeNull()
  })

  it('returns the overlap size', () => {
    expect(overlap2({ x: 0, y: 0, w: 50, d: 50 }, { x: 40, y: 10, w: 50, d: 50 })).toEqual({ w: 10, d: 40 })
  })

  it('returns null for separate boxes', () => {
    expect(overlap2({ x: 0, y: 0, w: 10, d: 10 }, { x: 20, y: 20, w: 10, d: 10 })).toBeNull()
  })
})

describe('rotatedFootprint', () => {
  it('swaps width and depth at 90 and 270', () => {
    expect(rotatedFootprint(140, 200, 90)).toEqual({ w: 200, d: 140 })
    expect(rotatedFootprint(140, 200, 270)).toEqual({ w: 200, d: 140 })
    expect(rotatedFootprint(140, 200, 180)).toEqual({ w: 140, d: 200 })
  })
})

describe('segmentBoxDistance', () => {
  it('measures the gap from an open door leaf to a desk', () => {
    expect(segmentBoxDistance({ x: 0, y: 0 }, { x: 98, y: 0 }, { x: 119, y: 0, w: 155, d: 60 })).toBeCloseTo(21)
  })

  it('is 0 when the segment touches or crosses the box', () => {
    expect(segmentBoxDistance({ x: 0, y: 5 }, { x: 100, y: 5 }, { x: 50, y: 0, w: 10, d: 10 })).toBe(0)
  })

  it('measures diagonal gaps to a corner', () => {
    expect(segmentBoxDistance({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 3, y: 14, w: 5, d: 5 })).toBeCloseTo(5)
  })
})
