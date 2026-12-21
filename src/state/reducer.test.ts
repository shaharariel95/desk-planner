import { describe, expect, it } from 'vitest'
import { presetById } from '../domain/presets/presets'
import { turnedBounds } from '../domain/geometry/shape'
import { resolveScene } from '../domain/scene/resolveScene'
import { roomBounds } from '../domain/walls'
import { initialEditorState, reducer } from './reducer'
import type { EditorState } from './actions'

function withBed(): EditorState {
  return reducer(initialEditorState(), { type: 'addItem', kind: 'bed-double', at: { x: 0, y: 0 } })
}

function onlyItem(state: EditorState) {
  const item = state.layout.items[0]
  if (!item) {
    throw new Error('no item')
  }
  return item
}

describe('reducer', () => {
  it('adds an item and selects it', () => {
    const s = withBed()
    expect(s.layout.items).toHaveLength(1)
    expect(s.selectedId).toBe(onlyItem(s).id)
  })

  it('rotates around the footprint centre', () => {
    const s = withBed()
    const rotated = onlyItem(reducer(s, { type: 'rotateItem', id: onlyItem(s).id, step: 90 }))
    expect(rotated).toMatchObject({ rotation: 90, x: -30, y: 30, w: 140, d: 200 })
  })

  it('R goes to the next right angle and Shift+R to the next 15°', () => {
    const s = withBed()
    const id = onlyItem(s).id
    const at32 = reducer(s, { type: 'turnItem', id, rotation: 32 })
    expect(onlyItem(reducer(at32, { type: 'rotateItem', id, step: 90 })).rotation).toBe(90)
    expect(onlyItem(reducer(at32, { type: 'rotateItem', id, step: 15 })).rotation).toBe(45)
    const at350 = reducer(s, { type: 'turnItem', id, rotation: 350 })
    expect(onlyItem(reducer(at350, { type: 'rotateItem', id, step: 15 })).rotation).toBe(0)
  })

  it('turns about the centre', () => {
    const bed = withBed()
    const id = onlyItem(bed).id
    const s = reducer(bed, { type: 'updateItem', id, patch: { x: 100, y: 100, w: 120, d: 60 } })
    const turned = onlyItem(reducer(s, { type: 'turnItem', id, rotation: 30 }))
    const box = turnedBounds(120, 60, 30)
    expect(turned.rotation).toBe(30)
    expect(turned.x + box.w / 2).toBeCloseTo(160, 9)
    expect(turned.y + box.d / 2).toBeCloseTo(130, 9)
  })

  it('stores turn angles normalised', () => {
    const s = withBed()
    const id = onlyItem(s).id
    expect(onlyItem(reducer(s, { type: 'turnItem', id, rotation: 375 })).rotation).toBe(15)
    expect(onlyItem(reducer(s, { type: 'turnItem', id, rotation: -15 })).rotation).toBe(345)
  })

  it('turns a workstation about its centre', () => {
    const s = reducer(initialEditorState(), { type: 'addWorkstation', at: { x: 0, y: 0 } })
    const id = s.layout.workstations[0]?.id ?? ''
    const placed = reducer(s, { type: 'moveWorkstation', id, x: 0, y: 0 })
    const turned = reducer(placed, { type: 'turnWorkstation', id, rotation: 405 }).layout.workstations[0]
    expect(turned?.placement.rotation).toBe(45)
  })

  it('clamps sizes to at least 1 cm', () => {
    const s = withBed()
    const id = onlyItem(s).id
    expect(onlyItem(reducer(s, { type: 'updateItem', id, patch: { w: 0, d: -5 } }))).toMatchObject({ w: 1, d: 1 })
    expect(reducer(s, { type: 'updateRoom', patch: { height: -5 } }).layout.room.height).toBe(1)
  })

  it('returns the same state for a refused room edit', () => {
    const s = withBed()
    expect(reducer(s, { type: 'setWallLength', wall: 'back', length: 0 })).toBe(s)
    expect(reducer(s, { type: 'removeCorner', id: 'nowhere' })).toBe(s)
    expect(reducer(s, { type: 'setCornerAngle', wall: 'back', angle: 360 })).toBe(s)
  })

  it('splits a wall under a fresh corner id and moves a corner', () => {
    const split = reducer(initialEditorState(), { type: 'splitWall', wall: 'back' })
    expect(split.layout.room.corners).toHaveLength(5)
    const id = split.layout.room.corners[1]!.id
    const moved = reducer(split, { type: 'moveCorner', id, to: { x: 150, y: -40 } })
    expect(moved.layout.room.corners[1]).toMatchObject({ x: 150, y: -40 })
  })

  it('nudges by exact amounts', () => {
    const s = withBed()
    const id = onlyItem(s).id
    expect(onlyItem(reducer(s, { type: 'nudgeItem', id, dx: 1, dy: -10 }))).toMatchObject({ x: 1, y: -10 })
  })

  it('moves an item to an exact position', () => {
    const s = withBed()
    expect(onlyItem(reducer(s, { type: 'moveItem', id: onlyItem(s).id, x: 12, y: 34 }))).toMatchObject({ x: 12, y: 34 })
  })

  it('clears the selection when the selected item is removed', () => {
    const s = withBed()
    const after = reducer(s, { type: 'removeItem', id: onlyItem(s).id })
    expect(after.layout.items).toHaveLength(0)
    expect(after.selectedId).toBeNull()
  })

  it('adds, updates and removes openings', () => {
    const s = initialEditorState()
    const added = reducer(s, { type: 'addOpening', opening: { kind: 'window', id: 'w', wall: 'back', offset: 10, width: 100, sill: 90, height: 120 } })
    expect(added.layout.openings).toHaveLength(2)
    const updated = reducer(added, { type: 'updateOpening', id: 'w', patch: { width: 0 } })
    expect(updated.layout.openings[1]).toMatchObject({ width: 1 })
    expect(reducer(updated, { type: 'removeOpening', id: 'w' }).layout.openings).toHaveLength(1)
  })

  it('keeps an opening within the length of its wall', () => {
    const s = initialEditorState()
    const past = reducer(s, { type: 'updateOpening', id: 'door-1', patch: { offset: 280 } })
    expect(past.layout.openings[0]).toMatchObject({ offset: 220, width: 80 })
    const negative = reducer(s, { type: 'updateOpening', id: 'door-1', patch: { offset: -10 } })
    expect(negative.layout.openings[0]).toMatchObject({ offset: 0 })
    const shrunk = reducer(past, { type: 'setWallLength', wall: 'front', length: 50 })
    expect(shrunk.layout.openings[0]).toMatchObject({ offset: 0, width: 50 })
  })

  it('adds a workstation, selects it and rotates it about its centre', () => {
    const s = reducer(initialEditorState(), { type: 'addWorkstation', at: { x: 0, y: 0 } })
    const ws = s.layout.workstations[0]
    expect(ws).toBeDefined()
    expect(s.selectedId).toBe(ws?.id)
    const id = ws?.id ?? ''
    const placed = reducer(s, { type: 'moveWorkstation', id, x: 0, y: 0 })
    const rotated = reducer(placed, { type: 'rotateWorkstation', id, step: 90 }).layout.workstations[0]
    expect(rotated?.placement).toEqual({ x: 35, y: -35, rotation: 90 })
  })

  it('keeps the lowest sit-stand height while the highest is being typed', () => {
    const s = reducer(initialEditorState(), { type: 'addWorkstation', at: { x: 0, y: 0 } })
    const id = s.layout.workstations[0]?.id ?? ''
    const desk = s.layout.workstations[0]?.desk
    if (!desk) {
      throw new Error('no desk')
    }
    const next = reducer(s, { type: 'updateWorkstation', id, patch: { desk: { ...desk, height: { min: 65, max: 1 } } } })
    expect(next.layout.workstations[0]?.desk.height).toEqual({ min: 65, max: 1 })
    expect(resolveScene(next.layout).workstations[0]?.desk).toMatchObject({ minTopZ: 1, maxTopZ: 65 })
  })

  it('clamps desk sizes, including both ends of a sit-stand range', () => {
    const s = reducer(initialEditorState(), { type: 'addWorkstation', at: { x: 0, y: 0 } })
    const id = s.layout.workstations[0]?.id ?? ''
    const desk = s.layout.workstations[0]?.desk
    if (!desk) {
      throw new Error('no desk')
    }
    const next = reducer(s, {
      type: 'updateWorkstation',
      id,
      patch: { desk: { ...desk, width: 0, depth: -4, thickness: 0, height: { min: 0, max: -5 }, legs: { ...desk.legs, width: 0 } } },
    }).layout.workstations[0]?.desk
    expect(next).toMatchObject({ width: 1, depth: 1, thickness: 1, height: { min: 1, max: 1 }, legs: { width: 1 } })
  })

  it('allows at most four monitors and four computers', () => {
    let s = reducer(initialEditorState(), { type: 'addWorkstation', at: { x: 0, y: 0 } })
    const workstationId = s.layout.workstations[0]?.id ?? ''
    for (let i = 0; i < 5; i++) {
      s = reducer(s, { type: 'addMonitor', workstationId, monitor: { id: `m${i}`, catalogueId: 'dell-u2724d', mount: 'stand', orientation: 'landscape' } })
      s = reducer(s, {
        type: 'addComputer',
        workstationId,
        computer: { id: `c${i}`, kind: 'tower', label: 'Tower', w: 22, d: 47, h: 48, place: 'under-right' },
      })
    }
    expect(s.layout.workstations[0]?.monitors).toHaveLength(4)
    expect(s.layout.workstations[0]?.computers).toHaveLength(4)
  })

  it('sets the power rating from a preset or a custom value', () => {
    const us = reducer(initialEditorState(), { type: 'setPower', patch: { preset: '120v-15a' } })
    expect(us.power).toEqual({ preset: '120v-15a', ratingW: 1800 })
    const custom = reducer(us, { type: 'setPower', patch: { preset: 'custom', ratingW: 2500 } })
    expect(custom.power).toEqual({ preset: 'custom', ratingW: 2500 })
  })

  it('switches units and snap settings', () => {
    const s = reducer(reducer(initialEditorState(), { type: 'setUnits', units: 'in' }), { type: 'setSnap', patch: { grid: 1 } })
    expect(s.units).toBe('in')
    expect(s.snap).toEqual({ grid: 1, edges: true })
  })
})

describe('wall features', () => {
  const radiator = { id: 'rad', kind: 'radiator' as const, wall: 'back' as const, offset: 280, width: 100, z: 10, height: 60, protrusion: 10 }

  it('adds a radiator, keeping it on its wall', () => {
    const s = reducer(initialEditorState(), { type: 'addWallFeature', feature: radiator })
    expect(s.layout.wallFeatures[0]).toMatchObject({ offset: 200, width: 100 })
  })

  it('clamps sizes to at least 1 cm and height above the floor to at least 0', () => {
    const s = reducer(initialEditorState(), { type: 'addWallFeature', feature: radiator })
    const u = reducer(s, { type: 'updateWallFeature', id: 'rad', patch: { protrusion: 0, width: -5, z: -3 } })
    expect(u.layout.wallFeatures[0]).toMatchObject({ protrusion: 1, width: 1, z: 0 })
  })

  it('removes a radiator', () => {
    const s = reducer(initialEditorState(), { type: 'addWallFeature', feature: radiator })
    expect(reducer(s, { type: 'removeWallFeature', id: 'rad' }).layout.wallFeatures).toEqual([])
  })
})

describe('wall items', () => {
  it('hangs a wall item on a wall the room still has', () => {
    let s = reducer(initialEditorState(), { type: 'removeCorner', id: 'back' })
    s = reducer(s, { type: 'addItem', kind: 'picture', at: { x: 50, y: 50 } })
    expect(() => resolveScene(s.layout)).not.toThrow()
    expect(s.layout.items.at(-1)!.wall!.wall).toBe('right')
  })

  it('hangs a wall item where the action says', () => {
    const s = reducer(initialEditorState(), { type: 'addItem', kind: 'picture', at: { x: 50, y: 50 }, mount: { wall: 'left', offset: 40 } })
    expect(s.layout.items.at(-1)!.wall).toEqual({ wall: 'left', offset: 40, z: 150 })
  })
})

describe('compare', () => {
  function named(name: string): EditorState {
    const s = initialEditorState()
    return { ...s, layout: { ...s.layout, name } }
  }

  it('starts comparing with Before and After copies', () => {
    const s = reducer(named('My room'), { type: 'startCompare' })
    expect(s.layout.name).toBe('After')
    expect(s.compare).toEqual({ other: { ...named('My room').layout, name: 'Before' }, ghost: true, originalName: 'My room', showingBefore: false })
    expect(reducer(s, { type: 'startCompare' })).toBe(s)
  })

  it('switches layouts and keeps both', () => {
    let s = reducer(named('My room'), { type: 'startCompare' })
    s = reducer(s, { type: 'setWallLength', wall: 'back', length: 400 })
    s = reducer(s, { type: 'switchLayout' })
    expect(s.layout.name).toBe('Before')
    expect(roomBounds(s.layout.room).w).toBe(300)
    expect(roomBounds(s.compare!.other.room).w).toBe(400)
    expect(s.compare?.showingBefore).toBe(true)
    s = reducer(s, { type: 'switchLayout' })
    expect(s.layout.name).toBe('After')
  })

  it('drops a selection that only exists in the other layout when switching', () => {
    let s = reducer(named('My room'), { type: 'startCompare' })
    s = reducer(s, { type: 'addItem', kind: 'plant', at: { x: 10, y: 10 } })
    expect(s.selectedId).not.toBeNull()
    expect(reducer(s, { type: 'switchLayout' }).selectedId).toBeNull()
  })

  it('stops comparing on the layout being shown, with its old name', () => {
    let s = reducer(named('My room'), { type: 'startCompare' })
    s = reducer(s, { type: 'switchLayout' })
    s = reducer(s, { type: 'setWallLength', wall: 'right', length: 350 })
    s = reducer(s, { type: 'endCompare' })
    expect(s.compare).toBeNull()
    expect(s.layout.name).toBe('My room')
    expect(roomBounds(s.layout.room).d).toBe(350)
  })

  it('keeps a new name when a comparison ends', () => {
    let s = reducer(named('My room'), { type: 'startCompare' })
    s = reducer(s, { type: 'renameLayout', name: 'Option B' })
    expect(reducer(s, { type: 'endCompare' }).layout.name).toBe('Option B')
    s = reducer(s, { type: 'switchLayout' })
    expect(reducer(s, { type: 'endCompare' }).layout.name).toBe('My room')
  })

  it('turns the ghost off and on', () => {
    let s = reducer(named('My room'), { type: 'startCompare' })
    s = reducer(s, { type: 'setGhost', on: false })
    expect(s.compare?.ghost).toBe(false)
  })

  it('ignores an empty layout name', () => {
    const s = reducer(named('My room'), { type: 'renameLayout', name: '  Option B ' })
    expect(s.layout.name).toBe('Option B')
    expect(reducer(s, { type: 'renameLayout', name: '   ' })).toBe(s)
  })
})

describe('selecting a wall', () => {
  it('selecting a wall clears the item selection and selecting an item clears the wall', () => {
    const bed = withBed()
    const wall = reducer(bed, { type: 'selectWall', wall: 'back' })
    expect(wall.selectedWall).toBe('back')
    expect(wall.selectedId).toBeNull()
    const item = reducer(wall, { type: 'select', id: onlyItem(bed).id })
    expect(item.selectedWall).toBeNull()
    expect(item.selectedId).toBe(onlyItem(bed).id)
  })

  it('a removed or split-away selected wall is no longer selected', () => {
    const s = reducer(initialEditorState(), { type: 'selectWall', wall: 'front' })
    expect(reducer(s, { type: 'removeCorner', id: 'front' }).selectedWall).toBeNull()
    expect(reducer(s, { type: 'splitWall', wall: 'front' }).selectedWall).toBe('front')
    expect(reducer(s, { type: 'updateRoom', patch: { height: 260 } }).selectedWall).toBe('front')
  })

  it('clears the selected wall for a new plan, and keeps it across a layout switch only if the room has it', () => {
    const s = reducer(initialEditorState(), { type: 'selectWall', wall: 'back' })
    expect(reducer(s, { type: 'replacePlan', layout: presetById('blank').layout() }).selectedWall).toBeNull()
    const comparing = reducer(s, { type: 'startCompare' })
    const lRoomLayout = { ...comparing.layout, room: { ...comparing.layout.room, corners: comparing.layout.room.corners.map((c, i) => ({ ...c, id: `k${i}` })) } }
    const changed = { ...comparing, layout: lRoomLayout, selectedWall: 'k0' }
    expect(reducer(changed, { type: 'switchLayout' }).selectedWall).toBeNull()
    expect(reducer({ ...comparing, selectedWall: 'back' }, { type: 'switchLayout' }).selectedWall).toBe('back')
  })
})

describe('replacePlan', () => {
  const office = () => presetById('small-office-after').layout()

  it('swaps in the layout, clears the selection and ends a comparison', () => {
    let s = reducer(withBed(), { type: 'startCompare' })
    expect(s.selectedId).not.toBeNull()
    s = reducer(s, { type: 'replacePlan', layout: office() })
    expect(s.layout).toEqual(office())
    expect(s.selectedId).toBeNull()
    expect(s.compare).toBeNull()
    expect(s.person).toEqual(initialEditorState().person)
  })

  it('replaces the person when one is given', () => {
    const person = { ...initialEditorState().person, stature: 190 }
    expect(reducer(initialEditorState(), { type: 'replacePlan', layout: office(), person }).person).toEqual(person)
  })

  it('starts a comparison with the new layout shown and the other as the ghost', () => {
    const other = presetById('small-office-before').layout()
    const s = reducer(initialEditorState(), { type: 'replacePlan', layout: office(), compareWith: other })
    expect(s.layout).toEqual(office())
    expect(s.compare).toEqual({ other, ghost: true, originalName: 'Small office, after', showingBefore: false })
  })

  it('fits doors and windows to their walls in both layouts', () => {
    const blank = initialEditorState().layout
    const door = blank.openings[0]!
    const odd = { ...blank, openings: [{ ...door, wall: 'front' as const, offset: 0, width: 500 }, { ...door, id: 'd2', wall: 'back' as const, offset: 250, width: 80 }] }
    const s = reducer(initialEditorState(), { type: 'replacePlan', layout: odd, compareWith: odd })
    for (const layout of [s.layout, s.compare!.other]) {
      expect(layout.openings.map((o) => [o.offset, o.width])).toEqual([[0, 300], [220, 80]])
    }
  })
})
