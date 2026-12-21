import { describe, expect, it } from 'vitest'
import { lRoom, testItem } from './checks/testLayouts'
import { blankLayout, type Layout, type Opening } from './model'
import { mountOf, moveCorner, moveWall, removeCorner, setCornerAngle, setWallLength, slideMount, splitWall } from './roomEdit'
import { rectRoom, roomBounds, wallBearing, wallInfo, wallName, pointOnWall } from './walls'

function rect(patch: Partial<Layout> = {}): Layout {
  return { ...blankLayout(), room: rectRoom(274, 300, 250), openings: [], ...patch }
}

function corner(l: Layout | null, id: string) {
  return l?.room.corners.find((c) => c.id === id)
}

const window = (id: string, offset: number): Opening => ({ kind: 'window', id, wall: 'back', offset, width: 60, sill: 90, height: 120 })

describe('room edits', () => {
  it('lengthens a wall by moving its end and the next wall with it', () => {
    const l = setWallLength(rect(), 'back', 300)
    expect(roomBounds(l!.room)).toEqual({ x: 0, y: 0, w: 300, d: 300 })
    expect(corner(l, 'right')).toMatchObject({ x: 300, y: 0 })
    expect(corner(l, 'front')).toMatchObject({ x: 300, y: 300 })
    expect(corner(l, 'left')).toMatchObject({ x: 0, y: 300 })
  })

  it('sets the angle at a wall start, turning that wall and keeping the one before', () => {
    const l = setCornerAngle(rect(), 'back', 80)
    expect(l).not.toBeNull()
    expect(corner(l, 'left')).toMatchObject({ x: 0, y: 300 })
    expect(corner(l, 'back')).toMatchObject({ x: 0, y: 0 })
    expect(wallBearing(l!.room, 'back')).toBe(10)
    expect(wallInfo(l!.room, 'back').length).toBeCloseTo(274, 9)
  })

  it('refuses edits that would break the room', () => {
    expect(moveCorner(rect(), 'right', { x: -50, y: 150 })).toBeNull()
    expect(setWallLength(rect(), 'back', 0)).toBeNull()
    expect(setCornerAngle(rect(), 'back', 0)).toBeNull()
    expect(setCornerAngle(rect(), 'back', 360)).toBeNull()
    expect(moveCorner(rect(), 'nowhere', { x: 10, y: 10 })).toBeNull()
    const triangle = removeCorner(rect(), 'front')
    expect(triangle?.room.corners).toHaveLength(3)
    expect(removeCorner(triangle!, 'back')).toBeNull()
  })

  it('splits a wall at its middle and moves what hangs on the far half', () => {
    const l = splitWall(rect({ openings: [window('far', 160), window('near', 20)] }), 'back', 'w5')
    expect(l?.room.corners).toHaveLength(5)
    expect(corner(l, 'w5')).toMatchObject({ name: 'Wall 1', x: 137, y: 0 })
    expect(wallName(l!.room, 'w5')).toBe('Wall 1')
    expect(l?.openings.find((o) => o.id === 'far')).toMatchObject({ wall: 'w5', offset: 23 })
    expect(l?.openings.find((o) => o.id === 'near')).toMatchObject({ wall: 'back', offset: 20 })
  })

  it('moves wall items and features across a split too', () => {
    const picture = testItem({ id: 'pic', layer: 'wall', w: 40, d: 3, h: 30, wall: { wall: 'back', offset: 200, z: 150 } })
    const socket = { kind: 'socket' as const, id: 's', wall: 'back', offset: 140, width: 8, z: 30, height: 8, protrusion: 1 }
    const l = splitWall(rect({ items: [picture], wallFeatures: [socket] }), 'back', 'w5')
    expect(l?.items[0]?.wall).toMatchObject({ wall: 'w5', offset: 63 })
    expect(l?.wallFeatures[0]).toMatchObject({ wall: 'w5', offset: 3 })
  })

  it('joins two walls on removing a corner and keeps the door where it was on the plan', () => {
    const door: Opening = { kind: 'door', id: 'd', wall: 'back', offset: 160, width: 80, height: 200, hinge: 'start', swing: 'in' }
    const split = splitWall(rect({ openings: [door] }), 'back', 'w5')!
    const before = pointOnWall(split.room, 'w5', split.openings[0]!.offset)
    const joined = removeCorner(split, 'w5')
    const after = joined!.openings[0]!
    expect(after.wall).toBe('back')
    const at = pointOnWall(joined!.room, after.wall, after.offset)
    expect(at.x).toBeCloseTo(before.x, 9)
    expect(at.y).toBeCloseTo(before.y, 9)
  })

  it('keeps a moved door within its new wall', () => {
    const door: Opening = { kind: 'door', id: 'd', wall: 'right', offset: 250, width: 40, height: 200, hinge: 'start', swing: 'in' }
    const l = setWallLength(rect({ openings: [door] }), 'right', 200)
    expect(l?.openings[0]).toMatchObject({ offset: 160, width: 40 })
  })
})

describe('sliding things along their wall', () => {
  const socket = { kind: 'socket' as const, id: 's', wall: 'right', offset: 50, width: 8, z: 30, height: 8, protrusion: 1 }
  const picture = testItem({ id: 'pic', kind: 'picture', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'front', offset: 100, z: 120 } })
  const slidable = () => rect({ openings: [window('w', 40)], wallFeatures: [socket], items: [picture, testItem({ id: 'bed' })] })

  it('slides an opening, a wall feature and a wall item along their wall', () => {
    expect(slideMount(slidable(), 'w', 90)?.openings[0]?.offset).toBe(90)
    expect(slideMount(slidable(), 's', 120)?.wallFeatures[0]?.offset).toBe(120)
    expect(slideMount(slidable(), 'pic', 30)?.items[0]?.wall?.offset).toBe(30)
    expect(mountOf(slidable(), 'pic')).toEqual({ wall: 'front', offset: 100, width: 60 })
    expect(mountOf(slidable(), 'w')).toEqual({ wall: 'back', offset: 40, width: 60 })
  })

  it('stops a slid mount at either end of its wall', () => {
    expect(slideMount(slidable(), 'w', -50)?.openings[0]?.offset).toBe(0)
    expect(slideMount(slidable(), 'w', 9999)?.openings[0]?.offset).toBe(274 - 60)
  })

  it('keeps a wall item wider than its wall at offset 0', () => {
    const wide = rect({ items: [testItem({ id: 'tv', kind: 'tv', layer: 'wall', w: 400, d: 5, h: 60, wall: { wall: 'back', offset: 0, z: 100 } })] })
    expect(slideMount(wide, 'tv', 40)?.items[0]?.wall?.offset).toBe(0)
  })

  it('refuses to slide something that does not hang on a wall', () => {
    expect(slideMount(slidable(), 'bed', 40)).toBeNull()
    expect(mountOf(slidable(), 'bed')).toBeNull()
    expect(slideMount(slidable(), 'nothing', 40)).toBeNull()
  })
})

describe('moving a wall', () => {
  const points = (l: Layout | null) => l?.room.corners.map((c) => [c.id, Math.round(c.x * 1e6) / 1e6, Math.round(c.y * 1e6) / 1e6])

  it('moves the back wall of a rectangle and the side walls change length', () => {
    expect(points(moveWall(rect(), 'back', { x: 0, y: 20 }))).toEqual([
      ['back', 0, 20],
      ['right', 274, 20],
      ['front', 274, 300],
      ['left', 0, 300],
    ])
  })

  it("keeps the neighbours' directions when they are slanted", () => {
    const slanted = rect({ room: { ...rectRoom(300, 300, 250), corners: rectRoom(300, 300, 250).corners.map((c) => (c.id === 'left' ? { ...c, x: -100 } : c)) } })
    const before = wallInfo(slanted.room, 'left')
    const moved = moveWall(slanted, 'back', { x: 0, y: 20 })!
    const after = wallInfo(moved.room, 'left')
    expect(after.dir.x).toBeCloseTo(before.dir.x, 9)
    expect(after.dir.y).toBeCloseTo(before.dir.y, 9)
    expect(after.length).toBeLessThan(before.length)
    expect(corner(moved, 'back')?.y).toBeCloseTo(20, 9)
  })

  it('refuses a move that would cross the opposite wall or leave a neighbour under 20 cm', () => {
    expect(moveWall(rect(), 'back', { x: 0, y: 290 })).toBeNull()
    expect(moveWall(rect(), 'back', { x: 0, y: 300 })).toBeNull()
    expect(moveWall(rect(), 'back', { x: 0, y: 400 })).toBeNull()
  })

  it('keeps things on the next wall where they were, and moves things on the moved wall with it', () => {
    const onRight: Opening = { kind: 'window', id: 'w', wall: 'right', offset: 100, width: 60, sill: 90, height: 120 }
    const onBack: Opening = { kind: 'door', id: 'd', wall: 'back', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' }
    const moved = moveWall(rect({ openings: [onRight, onBack] }), 'back', { x: 0, y: 20 })!
    expect(moved.openings[0]?.offset).toBe(80)
    expect(pointOnWall(moved.room, 'right', 80)).toEqual({ x: 274, y: 100 })
    expect(moved.openings[1]?.offset).toBe(20)
    expect(pointOnWall(moved.room, 'back', 20)).toEqual({ x: 20, y: 20 })
  })

  it('moves a wall of an L room', () => {
    const moved = moveWall(rect({ room: lRoom() }), 'c3', { x: 170, y: 150 })
    expect(corner(moved, 'c3')).toMatchObject({ x: 170, y: 150 })
    expect(corner(moved, 'c4')).toMatchObject({ x: 170, y: 300 })
  })
})
