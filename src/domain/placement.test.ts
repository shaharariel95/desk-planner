import { describe, expect, it } from 'vitest'
import { lRoom, testItem } from './checks/testLayouts'
import { blankLayout, type Layout } from './model'
import { findWallSpot, freeWallSpot } from './placement'
import { rectRoom } from './walls'

function withDoor(): Layout {
  return {
    ...blankLayout(),
    room: rectRoom(300, 300, 250),
    openings: [{ kind: 'door', id: 'd', wall: 'back', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' }],
  }
}

describe('findWallSpot with a height band', () => {
  const socket = { z: 30, h: 8, depth: 1 }
  const room = (items: Layout['items']): Layout => ({ ...blankLayout(), room: rectRoom(300, 300, 250), openings: [], items })

  it('keeps a socket clear of a bookshelf standing against the wall', () => {
    const shelf = testItem({ id: 'b', kind: 'bookshelf', x: 20, y: 0, w: 80, d: 30, h: 180 })
    expect(findWallSpot(room([shelf]), 8, 'feature', null, socket)).toEqual({ wall: 'back', offset: 100 })
  })

  it('lets a socket sit above furniture lower than it', () => {
    const low = testItem({ id: 'low', x: 20, y: 0, w: 80, d: 30, h: 20 })
    expect(findWallSpot(room([low]), 8, 'feature', null, socket)).toEqual({ wall: 'back', offset: 20 })
  })

  it('ignores furniture that stands away from the wall', () => {
    const shelf = testItem({ id: 'b', x: 20, y: 40, w: 80, d: 30, h: 180 })
    expect(findWallSpot(room([shelf]), 8, 'feature', null, socket)).toEqual({ wall: 'back', offset: 20 })
  })

  it('keeps clear of a turned item against another wall', () => {
    const shelf = testItem({ id: 'b', x: 270, y: 20, w: 80, d: 30, h: 180, rotation: 90 })
    expect(findWallSpot(room([shelf]), 8, 'feature', 'right', socket)).toEqual({ wall: 'right', offset: 100 })
  })
})

describe('freeWallSpot', () => {
  it('goes after the door already on the wall', () => {
    expect(freeWallSpot(withDoor(), 80, 'opening', null)).toEqual({ wall: 'back', offset: 100 })
  })

  it('tries the preferred wall first', () => {
    expect(freeWallSpot(withDoor(), 80, 'opening', 'left')).toEqual({ wall: 'left', offset: 20 })
  })

  it('skips a preferred wall the room does not have', () => {
    const layout = { ...blankLayout(), room: lRoom(), openings: [] }
    expect(freeWallSpot(layout, 80, 'opening', 'back')).toEqual({ wall: 'c0', offset: 20 })
  })

  it('lets a socket sit under a picture, but not in a doorway', () => {
    const picture = testItem({ id: 'p', kind: 'picture', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'back', offset: 100, z: 150 } })
    const layout = { ...withDoor(), items: [picture] }
    expect(freeWallSpot(layout, 8, 'feature', null)).toEqual({ wall: 'back', offset: 100 })
    expect(freeWallSpot(layout, 60, 'wall-item', null)).toEqual({ wall: 'back', offset: 160 })
  })

  it('falls back to 20 cm along the preferred or first wall when no wall has room', () => {
    const tiny = { ...blankLayout(), room: rectRoom(100, 100, 250), openings: [] }
    expect(freeWallSpot(tiny, 80, 'opening', null)).toEqual({ wall: 'back', offset: 20 })
    expect(freeWallSpot(tiny, 80, 'opening', 'left')).toEqual({ wall: 'left', offset: 20 })
  })
})
