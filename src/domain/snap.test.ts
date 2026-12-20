import { describe, expect, it } from 'vitest'
import { lRoom } from './checks/testLayouts'
import { snapPosition } from './snap'
import { rectRoom } from './walls'

const room = rectRoom(274, 300, 250)

describe('snapPosition', () => {
  it('snaps to a nearby wall', () => {
    expect(snapPosition({ x: 3, y: 50, w: 40, d: 40 }, [], room, { grid: 0, edges: true }).x).toBe(0)
  })

  it('snaps to the far wall using the item edge', () => {
    expect(snapPosition({ x: 231, y: 50, w: 40, d: 40 }, [], room, { grid: 0, edges: true }).x).toBe(234)
  })

  it('snaps to a neighbouring item edge', () => {
    expect(snapPosition({ x: 142, y: 0, w: 40, d: 40 }, [{ x: 97, y: 0, w: 40, d: 38 }], room, { grid: 0, edges: true }).x).toBe(137)
  })

  it('rounds to the grid when edge snapping is off', () => {
    expect(snapPosition({ x: 12.4, y: 7.6, w: 40, d: 40 }, [], room, { grid: 5, edges: false })).toEqual({ x: 10, y: 10 })
  })

  it('snaps to the inner wall of an L', () => {
    const at = snapPosition({ x: 107, y: 200, w: 40, d: 40 }, [], lRoom(), { grid: 0, edges: true })
    expect(at.x + 40).toBe(150)
  })

  it('leaves the position alone with nothing in range', () => {
    expect(snapPosition({ x: 100.3, y: 120.7, w: 40, d: 40 }, [], room, { grid: 0, edges: true })).toEqual({ x: 100.3, y: 120.7 })
  })
})
