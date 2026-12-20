import { describe, expect, it } from 'vitest'
import { rectRoom } from '../walls'
import { quadOutsideRoom } from './polygon'
import {
  insetQuad,
  pointInQuad,
  pointQuadDistance,
  segmentQuadDistance,
  quadBounds,
  quadCentre,
  quadOfBox,
  quadOpeningOverlap,
  quadOverlapDepth,
  turnedBounds,
  turnedRect,
  turnPoint,
  type Quad,
} from './shape'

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

  it('equals min(w, d) of the overlap for straight boxes', () => {
    const a = { x: 0, y: 0, w: 100, d: 60 }
    const b = { x: 80, y: 30, w: 50, d: 50 }
    expect(quadOverlapDepth(quadOfBox(a), quadOfBox(b))).toBe(20)
    expect(quadOverlapDepth(quadOfBox(a), quadOfBox({ x: 100, y: 0, w: 10, d: 10 }))).toBeNull()
  })

  it('measures a 45° square into a straight one', () => {
    const square = turnedRect({ x: 100 - 20 * Math.SQRT2, y: 100 - 20 * Math.SQRT2, w: 40 * Math.SQRT2, d: 40 * Math.SQRT2 }, 40, 40, 45)
    expect(quadOverlapDepth(square, quadOfBox({ x: 120, y: 60, w: 80, d: 80 }))).toBeCloseTo(100 + 20 * Math.SQRT2 - 120, 9)
  })

  it('reports touching shapes as no overlap', () => {
    const b = { x: 50, y: 50, ...turnedBounds(100, 50, 30) }
    const a = turnedRect(b, 100, 50, 30)
    const front = turnPoint({ x: 0, y: 50 }, 30)
    const next = turnedRect({ ...b, x: b.x + front.x, y: b.y + front.y }, 100, 50, 30)
    expect(quadOverlapDepth(a, next)).toBeNull()
    const lift = quadBounds(a).y
    const atWall = a.map((p) => ({ x: p.x, y: p.y - lift })) as unknown as Quad
    expect(quadOutsideRoom(atWall, rectRoom(400, 400, 250))).toBe(0)
  })

  it('reports a turned corner past the wall', () => {
    const a = turnedRect({ x: 50, y: 50, ...turnedBounds(100, 50, 30) }, 100, 50, 30)
    const lift = quadBounds(a).y + 7
    const past = a.map((p) => ({ x: p.x, y: p.y - lift })) as unknown as Quad
    expect(quadOutsideRoom(past, rectRoom(400, 400, 250))).toBeCloseTo(7, 9)
  })

  it('measures a turned item in a window strip along and across the wall', () => {
    const half = 30 * Math.SQRT2
    const diamond = turnedRect({ x: 150 - half, y: 0, w: 2 * half, d: 2 * half }, 60, 60, 45)
    const strip = quadOfBox({ x: 100, y: 0, w: 100, d: 1 })
    expect(quadOpeningOverlap(diamond, strip, { x: 1, y: 0 })).toBeCloseTo(2, 9)
    expect(quadOpeningOverlap(quadOfBox({ x: 90, y: 0, w: 40, d: 20 }), strip, { x: 1, y: 0 })).toBe(30)
    expect(quadOpeningOverlap(quadOfBox({ x: 0, y: 0, w: 40, d: 20 }), strip, { x: 1, y: 0 })).toBeNull()
  })

  it('measures from a point to a turned shape', () => {
    const square = turnedRect({ x: 100 - 20 * Math.SQRT2, y: 100 - 20 * Math.SQRT2, w: 40 * Math.SQRT2, d: 40 * Math.SQRT2 }, 40, 40, 45)
    expect(pointQuadDistance({ x: 100, y: 100 }, square)).toBe(0)
    expect(pointInQuad({ x: 100, y: 100 }, square)).toBe(true)
    expect(pointQuadDistance({ x: 140, y: 100 }, square)).toBeCloseTo(40 - 20 * Math.SQRT2, 9)
    expect(pointInQuad({ x: 100 + 20 * Math.SQRT2 - 1, y: 100 - 20 * Math.SQRT2 + 1 }, square)).toBe(false)
    expect(segmentQuadDistance({ x: 0, y: 100 }, { x: 200, y: 100 }, square)).toBe(0)
    expect(segmentQuadDistance({ x: 140, y: 0 }, { x: 140, y: 200 }, square)).toBeCloseTo(40 - 20 * Math.SQRT2, 9)
  })

  it('insets every edge of a turned shape', () => {
    const q = turnedRect({ x: 0, y: 0, ...turnedBounds(100, 50, 30) }, 100, 50, 30)
    const inner = insetQuad(q, 5)
    expect(Math.hypot(inner[1].x - inner[0].x, inner[1].y - inner[0].y)).toBeCloseTo(90, 9)
    expect(Math.hypot(inner[3].x - inner[0].x, inner[3].y - inner[0].y)).toBeCloseTo(40, 9)
    expect(quadCentre(inner).x).toBeCloseTo(quadCentre(q).x, 9)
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
