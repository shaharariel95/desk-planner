import { describe, expect, it } from 'vitest'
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
    const rotated = onlyItem(reducer(s, { type: 'rotateItem', id: onlyItem(s).id }))
    expect(rotated).toMatchObject({ rotation: 90, x: -30, y: 30, w: 140, d: 200 })
  })

  it('clamps sizes to at least 1 cm', () => {
    const s = withBed()
    const id = onlyItem(s).id
    expect(onlyItem(reducer(s, { type: 'updateItem', id, patch: { w: 0, d: -5 } }))).toMatchObject({ w: 1, d: 1 })
    expect(reducer(s, { type: 'updateRoom', patch: { width: -5, depth: 0 } }).layout.room).toMatchObject({ width: 1, depth: 1 })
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
    const shrunk = reducer(past, { type: 'updateRoom', patch: { width: 50 } })
    expect(shrunk.layout.openings[0]).toMatchObject({ offset: 0, width: 50 })
  })

  it('switches units and snap settings', () => {
    const s = reducer(reducer(initialEditorState(), { type: 'setUnits', units: 'in' }), { type: 'setSnap', patch: { grid: 1 } })
    expect(s.units).toBe('in')
    expect(s.snap).toEqual({ grid: 1, edges: true })
  })
})
