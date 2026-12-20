import { describe, expect, it } from 'vitest'
import type { Room } from './model'
import { isRectangle, pointOnWall, rectRoom, roomBounds, roomWalls, wallFrame, wallLength, wallName, wallRef } from './walls'

const room = rectRoom(274, 300, 250)

const triangle: Room = {
  corners: [
    { id: 'a', name: 'Wall A', x: -10, y: 0 },
    { id: 'b', name: 'Wall B', x: 100, y: 0 },
    { id: 'c', name: 'Wall C', x: 40, y: 80 },
  ],
  height: 250,
}

describe('wallRef', () => {
  it('reads a "… wall" name as "the … wall" and leaves other names alone', () => {
    expect(wallRef('Back wall')).toBe('the back wall')
    expect(wallRef('Wall 4')).toBe('Wall 4')
  })
})

describe('wall frames', () => {
  it('runs clockwise from each wall start corner, with an inward normal', () => {
    expect(wallFrame(room, 'back')).toEqual({ start: { x: 0, y: 0 }, dir: { x: 1, y: 0 }, inward: { x: 0, y: 1 } })
    expect(wallFrame(room, 'right')).toEqual({ start: { x: 274, y: 0 }, dir: { x: 0, y: 1 }, inward: { x: -1, y: 0 } })
    expect(wallFrame(room, 'front')).toEqual({ start: { x: 274, y: 300 }, dir: { x: -1, y: 0 }, inward: { x: 0, y: -1 } })
    expect(wallFrame(room, 'left')).toEqual({ start: { x: 0, y: 300 }, dir: { x: 0, y: -1 }, inward: { x: 1, y: 0 } })
  })

  it('gives wall lengths', () => {
    expect(wallLength(room, 'left')).toBe(300)
    expect(wallLength(room, 'back')).toBe(274)
  })

  it('maps an offset along a wall to a point', () => {
    expect(pointOnWall(room, 'left', 202)).toEqual({ x: 0, y: 98 })
    expect(pointOnWall(room, 'front', 20)).toEqual({ x: 254, y: 300 })
  })

  it("names a rectangle's walls", () => {
    expect(wallName(room, 'left')).toBe('Left wall')
    expect(roomWalls(room).map((w) => w.name)).toEqual(['Back wall', 'Right wall', 'Front wall', 'Left wall'])
  })

  it('bounds a room', () => {
    expect(roomBounds(triangle)).toEqual({ x: -10, y: 0, w: 110, d: 80 })
    expect(roomBounds(room)).toEqual({ x: 0, y: 0, w: 274, d: 300 })
  })

  it('walks an angled wall', () => {
    const wall = roomWalls(triangle)[1]!
    expect(wall.length).toBeCloseTo(100)
    expect(wall.dir.x).toBeCloseTo(-0.6)
    expect(wall.dir.y).toBeCloseTo(0.8)
    expect(wall.inward.x).toBeCloseTo(-0.8)
    expect(wall.inward.y).toBeCloseTo(-0.6)
  })

  it('tells a grid-aligned rectangle apart', () => {
    expect(isRectangle(room)).toBe(true)
    expect(isRectangle(triangle)).toBe(false)
  })
})
