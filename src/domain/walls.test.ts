import { describe, expect, it } from 'vitest'
import type { Room } from './model'
import { pointOnWall, wallFrame, wallLength } from './walls'

const room: Room = { width: 274, depth: 300, height: 250 }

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
})
