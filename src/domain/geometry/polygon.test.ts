import { describe, expect, it } from 'vitest'
import { lRoom } from '../checks/testLayouts'
import type { Room, Vec2 } from '../model'
import { rectRoom } from '../walls'
import {
  interiorPoint,
  isValidRoom,
  offsetPolygon,
  pointInPolygon,
  pointPolygonDistance,
  polygonArea,
  quadOutsideRoom,
  rayToWalls,
  roomPolygon,
} from './polygon'
import type { Quad } from './shape'

const L = roomPolygon(lRoom())
const rect = rectRoom(274, 300, 250)

function roomOf(points: Vec2[]): Room {
  return { corners: points.map((p, i) => ({ id: `k${i}`, name: `Wall ${i + 1}`, ...p })), height: 250 }
}

function quad(points: [number, number][]): Quad {
  return points.map(([x, y]) => ({ x, y })) as unknown as Quad
}

describe('polygon geometry', () => {
  it('measures a signed area, positive when clockwise on the plan', () => {
    expect(polygonArea(L)).toBe(67500)
    expect(polygonArea([...L].reverse())).toBe(-67500)
  })

  it('accepts simple clockwise rooms and refuses the rest', () => {
    expect(isValidRoom(lRoom())).toBe(true)
    expect(isValidRoom(rect)).toBe(true)
    const bowTie = roomOf([
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
    ])
    expect(isValidRoom(bowTie)).toBe(false)
    expect(isValidRoom(roomOf([...L].reverse()))).toBe(false)
    const shortWall = roomOf([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 100 },
      { x: 0, y: 100 },
    ])
    expect(isValidRoom(shortWall)).toBe(false)
    expect(isValidRoom(roomOf([{ x: 0, y: 0 }, { x: 100, y: 0 }]))).toBe(false)
  })

  it('finds points inside, counting the walls themselves as inside', () => {
    expect(pointInPolygon({ x: 200, y: 200 }, L)).toBe(false)
    expect(pointInPolygon({ x: 100, y: 100 }, L)).toBe(true)
    expect(pointInPolygon({ x: 150, y: 200 }, L)).toBe(true)
    expect(pointPolygonDistance({ x: 200, y: 200 }, L)).toBe(50)
  })

  it('measures how far a turned item pokes outside the room', () => {
    const atBack = quad([
      [20, 0],
      [80, 0],
      [80, 40],
      [20, 40],
    ])
    expect(quadOutsideRoom(atBack, rect)).toBe(0)
    const pastBack = quad([
      [20, -7],
      [80, -7],
      [80, 40],
      [20, 40],
    ])
    expect(quadOutsideRoom(pastBack, rect)).toBeCloseTo(7, 9)
    const overCorner = quad([
      [120, 120],
      [180, 120],
      [180, 180],
      [120, 180],
    ])
    expect(quadOutsideRoom(overCorner, lRoom())).toBeCloseTo(30, 9)
  })

  it('catches the inside corner of an L poking into an item whose corners are all inside', () => {
    const diamond = quad([
      [145, 90],
      [200, 145],
      [145, 200],
      [90, 145],
    ])
    expect(diamond.every((p) => pointInPolygon(p, L))).toBe(true)
    expect(Math.round(quadOutsideRoom(diamond, lRoom()) * 100) / 100).toBe(31.82)
  })

  it('catches a wall that runs right through an item, with both its ends outside', () => {
    const slot = roomOf([
      { x: 0, y: 0 },
      { x: 190, y: 0 },
      { x: 190, y: 300 },
      { x: 210, y: 300 },
      { x: 210, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 400 },
      { x: 0, y: 400 },
    ])
    expect(isValidRoom(slot)).toBe(true)
    const desk = quad([
      [100, 100],
      [300, 100],
      [300, 150],
      [100, 150],
    ])
    expect(quadOutsideRoom(desk, slot)).toBeCloseTo(90, 9)
    const besideSlot = quad([
      [20, 100],
      [190, 100],
      [190, 150],
      [20, 150],
    ])
    expect(quadOutsideRoom(besideSlot, slot)).toBe(0)
  })

  it('casts a ray to the nearest wall', () => {
    expect(rayToWalls(lRoom(), { x: 100, y: 200 }, { x: 1, y: 0 })).toBe(50)
    expect(rayToWalls(lRoom(), { x: 100, y: 100 }, { x: 1, y: 0 })).toBe(200)
    expect(rayToWalls(lRoom(), { x: 150, y: 200 }, { x: 1, y: 0 })).toBe(0)
    expect(rayToWalls(lRoom(), { x: 0, y: 100 }, { x: 1, y: 0 })).toBe(300)
  })

  it('grows a polygon outward with mitred corners', () => {
    expect(offsetPolygon(roomPolygon(rect), 10)).toEqual([
      { x: -10, y: -10 },
      { x: 284, y: -10 },
      { x: 284, y: 310 },
      { x: -10, y: 310 },
    ])
  })

  it('finds a point on the floor', () => {
    expect(pointInPolygon(interiorPoint(lRoom()), L)).toBe(true)
    const p = interiorPoint(lRoom())
    expect(pointPolygonDistance(p, L)).toBeGreaterThan(0)
  })
})
