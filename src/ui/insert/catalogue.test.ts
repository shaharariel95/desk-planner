import { describe, expect, it } from 'vitest'
import { lRoom } from '../../domain/checks/testLayouts'
import { MONITORS } from '../../data/monitors'
import { defaultWorkstation } from '../../data/workstation'
import { blankLayout, type Layout } from '../../domain/model'
import { rectRoom } from '../../domain/walls'
import type { EditorState } from '../../state/actions'
import { initialEditorState } from '../../state/reducer'
import { INSERT_GROUPS, type InsertEntry, type InsertResult } from './catalogue'

function stateOf(patch: Partial<Layout> = {}, selectedId: string | null = null): EditorState {
  return { ...initialEditorState(), layout: { ...blankLayout(), room: rectRoom(300, 300, 250), openings: [], ...patch }, selectedId }
}

function entry(label: string): InsertEntry {
  const found = INSERT_GROUPS.flatMap((g) => g.entries).find((e) => e.label === label)
  if (!found) {
    throw new Error(`no entry ${label}`)
  }
  return found
}

function built(label: string, state: EditorState, preferWall: string | null = null): Extract<InsertResult, { ok: true }> {
  const result = entry(label).build({ state, preferWall })
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result
}

const ws = (id: string, monitors = 0) => ({
  ...defaultWorkstation(id, { x: 0, y: 0 }),
  monitors: Array.from({ length: monitors }, (_, i) => ({ id: `m${i}`, catalogueId: MONITORS[0]!.id, mount: 'stand' as const, orientation: 'landscape' as const })),
})

describe('INSERT_GROUPS', () => {
  it('has the five menus and their entries in order', () => {
    expect(INSERT_GROUPS.map((g) => g.label)).toEqual(['Furniture', 'Doors and windows', 'Power and pipes', 'On the wall', 'Desk'])
    expect(INSERT_GROUPS[0]!.entries).toHaveLength(13)
    expect(INSERT_GROUPS.slice(1).map((g) => g.entries.map((e) => e.label))).toEqual([
      ['Door', 'Patio door', 'Open doorway', 'Window'],
      ['Socket', 'Light switch', 'Radiator', 'Pipe'],
      ['Picture', 'Wall shelf', 'Wall TV', 'Wall coat rack'],
      ['Workstation', 'Monitor', 'Tower PC', 'Mini PC', 'Laptop'],
    ])
  })
})

describe('inserting', () => {
  it('puts a door on the first free wall and says where', () => {
    const r = built('Door', stateOf())
    expect(r.action).toMatchObject({ type: 'addOpening', opening: { kind: 'door', wall: 'back', offset: 20, width: 80, height: 200 } })
    expect(r.announce).toBe('Added Door on the back wall, 20 cm from the corner with the left wall.')
  })

  it('makes a patio door 180 by 210, opening on the start half', () => {
    expect(built('Patio door', stateOf()).action).toMatchObject({ opening: { kind: 'patio', width: 180, height: 210, opens: 'start' } })
  })

  it('refuses a patio door when no wall has room for it, and says what to do', () => {
    const small = stateOf({ room: rectRoom(200, 200, 250) })
    expect(entry('Patio door').build({ state: small, preferWall: null })).toEqual({
      ok: false,
      reason: 'No wall has a free 180 cm for a patio door, 20 cm clear of the corners and of anything else on it. Move something on a wall, or lengthen one.',
    })
    expect(built('Door', small).action).toMatchObject({ opening: { kind: 'door', wall: 'back', offset: 20 } })
  })

  it('refuses a window rather than overlap the only free wall’s opening', () => {
    const full = stateOf({
      room: rectRoom(140, 140, 250),
      openings: (['back', 'right', 'front', 'left'] as const).map((wall) => ({ kind: 'window' as const, id: wall, wall, offset: 20, width: 100, sill: 90, height: 120 })),
    })
    expect(entry('Window').build({ state: full, preferWall: null }).ok).toBe(false)
  })

  it('gives the services their sizes', () => {
    expect(built('Light switch', stateOf()).action).toMatchObject({ feature: { kind: 'switch', width: 8, height: 8, z: 105 } })
    expect(built('Radiator', stateOf()).action).toMatchObject({ feature: { kind: 'radiator', width: 100, z: 15, height: 60, protrusion: 10 } })
    expect(built('Pipe', stateOf()).action).toMatchObject({ feature: { kind: 'pipe', width: 4, z: 0, height: 250, protrusion: 4 } })
  })

  it('hangs a picture on a wall an L room has', () => {
    const r = built('Picture', stateOf({ room: lRoom() }))
    expect(r.action).toMatchObject({ type: 'addItem', kind: 'picture', mount: { wall: 'c0', offset: 20 } })
  })

  it('puts a socket and a picture beside a tall bookshelf at the wall, not behind it', () => {
    const shelf = { kind: 'bookshelf' as const, id: 'b', label: 'Bookshelf', layer: 'floor' as const, x: 20, y: 0, rotation: 0 as const, w: 80, d: 30, h: 180 }
    const state = stateOf({ items: [shelf] })
    expect(built('Socket', state).action).toMatchObject({ feature: { wall: 'back', offset: 100 } })
    expect(built('Picture', state).action).toMatchObject({ mount: { wall: 'back', offset: 100 } })
  })

  it('keeps a new coat rack clear of furniture at the wall between 80 and 180 cm', () => {
    const shelf = { kind: 'bookshelf' as const, id: 'b', label: 'Bookshelf', layer: 'floor' as const, x: 20, y: 0, rotation: 0 as const, w: 80, d: 30, h: 120 }
    const state = stateOf({ items: [shelf] })
    expect(built('Wall coat rack', state).action).toMatchObject({ mount: { wall: 'back', offset: 100 } })
    expect(built('Picture', state).action).toMatchObject({ mount: { wall: 'back', offset: 20 } })
  })

  it('goes on the wall the elevation shows', () => {
    expect(built('Socket', stateOf(), 'right').action).toMatchObject({ feature: { wall: 'right' } })
  })
})

describe('monitors and computers', () => {
  it('needs a workstation', () => {
    expect(entry('Monitor').build({ state: stateOf(), preferWall: null })).toEqual({ ok: false, reason: 'Add a workstation first.' })
  })

  it('needs one selected when there are two', () => {
    const state = stateOf({ workstations: [ws('a'), ws('b')] })
    expect(entry('Monitor').build({ state, preferWall: null })).toEqual({ ok: false, reason: 'Select a workstation first.' })
    expect(built('Monitor', { ...state, selectedId: 'b' }).action).toMatchObject({ type: 'addMonitor', workstationId: 'b' })
  })

  it('uses the only workstation, selected or not', () => {
    const r = built('Laptop', stateOf({ workstations: [ws('a')] }))
    expect(r.action).toMatchObject({ type: 'addComputer', workstationId: 'a', computer: { kind: 'laptop', w: 31, d: 22, h: 2, laptopMode: 'open' } })
    expect(r.announce).toBe('Added Laptop to Workstation.')
  })

  it('stops at four monitors', () => {
    const state = stateOf({ workstations: [ws('a', 4)] })
    expect(entry('Monitor').build({ state, preferWall: null })).toEqual({ ok: false, reason: 'This workstation has 4 monitors, the most it takes.' })
  })
})
