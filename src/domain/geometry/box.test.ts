import { describe, expect, it } from 'vitest'
import { overlap2 } from './box'
import { quadOfBox, segmentQuadDistance } from './shape'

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

describe('segmentQuadDistance on straight boxes', () => {
  it('measures the gap from an open door leaf to a desk', () => {
    expect(segmentQuadDistance({ x: 0, y: 0 }, { x: 98, y: 0 }, quadOfBox({ x: 119, y: 0, w: 155, d: 60 }))).toBeCloseTo(21)
  })

  it('is 0 when the segment touches or crosses the box', () => {
    expect(segmentQuadDistance({ x: 0, y: 5 }, { x: 100, y: 5 }, quadOfBox({ x: 50, y: 0, w: 10, d: 10 }))).toBe(0)
  })

  it('measures diagonal gaps to a corner', () => {
    expect(segmentQuadDistance({ x: 0, y: 0 }, { x: 0, y: 10 }, quadOfBox({ x: 3, y: 14, w: 5, d: 5 }))).toBeCloseTo(5)
  })
})
