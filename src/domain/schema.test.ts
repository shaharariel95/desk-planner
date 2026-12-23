import { describe, expect, it } from 'vitest'
import { initialEditorState } from '../state/reducer'
import type { EditorState } from '../state/actions'
import { demoAfterWs, demoBeforeWs, patioRoom } from './checks/testLayouts'
import type { Layout } from './model'
import { MAX_ITEMS, MAX_LENGTH_CM, migrations, parsePersisted, SCHEMA_VERSION, toPersisted, type PersistedState } from './schema'
import { rectRoom, roomBounds } from './walls'

function richAfter(): Layout {
  const after = demoAfterWs()
  const ws = after.workstations[0]!
  return {
    ...after,
    room: { ...after.room, floorTile: { size: 30 } },
    openings: [
      ...after.openings,
      { kind: 'window', id: 'win', wall: 'back', offset: 40, width: 120, sill: 90, height: 120 },
      { kind: 'opening', id: 'arch', wall: 'right', offset: 10, width: 70, height: 210 },
    ],
    wallFeatures: [
      { id: 'sock', kind: 'socket', wall: 'back', offset: 20, width: 8, z: 30, height: 8, protrusion: 1, label: 'Double socket' },
    ],
    items: [
      { id: 'pic', kind: 'picture', label: 'Picture', layer: 'wall', x: 50, y: 0, rotation: 0, w: 60, d: 2, h: 40, wall: { wall: 'back', offset: 50, z: 150 } },
      { id: 'rug', kind: 'rug', label: 'Rug', layer: 'rug', x: 60, y: 120, rotation: 90, w: 160, d: 230, h: 1 },
    ],
    workstations: [
      {
        ...ws,
        desk: { ...ws.desk, shape: 'L', height: { min: 65, max: 125 }, wing: { side: 'left', length: 100, depth: 60 }, legs: { ...ws.desk.legs, type: 'sitstand' } },
        underDesk: [{ id: 'ud', label: 'Drawers', w: 40, d: 50, h: 60, side: 'left' }],
      },
      demoBeforeWs().workstations[0]!,
    ],
  }
}

function roomAsVersion2(layout: Layout) {
  const { w, d } = roomBounds(layout.room)
  const { corners: _corners, ...rest } = layout.room
  return { ...layout, room: { width: w, depth: d, ...rest } }
}

function asVersion2(p: PersistedState) {
  return {
    ...p,
    version: 2,
    layout: roomAsVersion2(p.layout),
    compare: p.compare && { ...p.compare, other: roomAsVersion2(p.compare.other) },
  }
}

function stateWith(layout: Layout, patch: Partial<EditorState> = {}): EditorState {
  return { ...initialEditorState(), layout, ...patch }
}

describe('persisted state', () => {
  it('round-trips the demo after through toPersisted and parsePersisted', () => {
    const persisted = toPersisted(stateWith(richAfter(), { units: 'in', selectedId: 'ws' }))
    const back = parsePersisted(JSON.parse(JSON.stringify(persisted)))
    expect(back).toEqual({ ok: true, state: persisted })
    expect(persisted.version).toBe(SCHEMA_VERSION)
    expect(persisted).not.toHaveProperty('selectedId')
    expect(persisted).not.toHaveProperty('snap')
  })

  it('loads a saved sofa and coat rack', () => {
    const layout = {
      ...richAfter(),
      items: [
        { id: 's', kind: 'sofa' as const, label: 'Sofa', layer: 'floor' as const, x: 50, y: 150, rotation: 0 as const, w: 200, d: 90, h: 85 },
        { id: 'c', kind: 'coat-rack' as const, label: 'Wall coat rack', layer: 'wall' as const, x: 0, y: 0, rotation: 0 as const, w: 90, d: 30, h: 100, wall: { wall: 'right' as const, offset: 40, z: 80 } },
      ],
    }
    const persisted = toPersisted(stateWith(layout))
    expect(parsePersisted(JSON.parse(JSON.stringify(persisted)))).toEqual({ ok: true, state: persisted })
  })

  it('loads an old workstation with no keyboard or mouse as having none', () => {
    const persisted = toPersisted(stateWith(richAfter()))
    const old = JSON.parse(JSON.stringify(persisted)) as { layout: { workstations: Record<string, unknown>[] } }
    for (const ws of old.layout.workstations) {
      delete ws.keyboard
      delete ws.mouse
    }
    const back = parsePersisted(old)
    expect(back.ok && back.state.layout.workstations.map((w) => [w.keyboard, w.mouse])).toEqual([
      [null, null],
      [null, null],
    ])
  })

  it('keeps panel legs with holes, and loads legs saved with no pattern', () => {
    const layout = richAfter()
    const ws = layout.workstations[0]!
    layout.workstations[0] = { ...ws, desk: { ...ws.desk, legs: { ...ws.desk.legs, type: 'panel', pattern: 'holes' } } }
    const persisted = toPersisted(stateWith(layout))
    const back = parsePersisted(JSON.parse(JSON.stringify(persisted)))
    expect(back).toEqual({ ok: true, state: persisted })
    expect(back.ok && back.state.layout.workstations[1]!.desk.legs).not.toHaveProperty('pattern')
  })

  it('round-trips a compare state', () => {
    const persisted = toPersisted(stateWith(richAfter(), { compare: { other: demoBeforeWs(), ghost: false, originalName: 'My room', showingBefore: true } }))
    expect(parsePersisted(JSON.parse(JSON.stringify(persisted)))).toEqual({ ok: true, state: persisted })
  })

  it('rejects a layout with a negative desk width as invalid', () => {
    const layout = richAfter()
    layout.workstations[0]!.desk.width = -5
    expect(parsePersisted(toPersisted(stateWith(layout)))).toEqual({ ok: false, reason: 'invalid' })
  })

  it('rejects sizes and counts too big to draw', () => {
    const room = richAfter()
    room.room = rectRoom(MAX_LENGTH_CM + 1, 300, 250)
    expect(parsePersisted(toPersisted(stateWith(room)))).toEqual({ ok: false, reason: 'invalid' })
    const crowded = richAfter()
    crowded.items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ ...richAfter().items[1]!, id: `rug-${i}` }))
    expect(parsePersisted(toPersisted(stateWith(crowded)))).toEqual({ ok: false, reason: 'invalid' })
    const biggest = richAfter()
    biggest.room = rectRoom(MAX_LENGTH_CM, MAX_LENGTH_CM, 250)
    expect(parsePersisted(toPersisted(stateWith(biggest))).ok).toBe(true)
  })

  it('rejects a door with an unknown kind as invalid', () => {
    const persisted = toPersisted(stateWith(richAfter()))
    const raw = JSON.parse(JSON.stringify(persisted))
    raw.layout.openings[0].kind = 'portal'
    expect(parsePersisted(raw)).toEqual({ ok: false, reason: 'invalid' })
  })

  it('rejects anything that is not an object', () => {
    for (const input of [null, 'x', [], 42, undefined]) {
      expect(parsePersisted(input)).toEqual({ ok: false, reason: 'invalid' })
    }
  })

  it('refuses a newer version', () => {
    const valid = toPersisted(stateWith(richAfter()))
    expect(parsePersisted({ ...valid, version: SCHEMA_VERSION + 1 })).toEqual({ ok: false, reason: 'newer-version' })
  })

  it('accepts any whole-degree angle and rejects others', () => {
    const at = (rotation: number) => {
      const layout = richAfter()
      layout.items[1] = { ...layout.items[1]!, rotation }
      return parsePersisted(JSON.parse(JSON.stringify(toPersisted(stateWith(layout)))))
    }
    expect(at(32).ok).toBe(true)
    for (const bad of [32.5, 360, -1]) {
      expect(at(bad)).toEqual({ ok: false, reason: 'invalid' })
    }
  })

  it('opens a version-1 file with its room turned into corners', () => {
    const valid = toPersisted(stateWith(richAfter()))
    expect(valid.layout.items.some((i) => i.rotation === 90)).toBe(true)
    expect(parsePersisted({ ...asVersion2(valid), version: 1 })).toEqual({ ok: true, state: valid })
  })

  it('migrates a version-2 room to corners', () => {
    const valid = toPersisted(stateWith(richAfter(), { compare: { other: demoBeforeWs(), ghost: true, originalName: 'x', showingBefore: false } }))
    const old = asVersion2(valid)
    expect(old.layout.room).toEqual({ width: 274, depth: 300, height: 250, floorTile: { size: 30 } })
    const result = parsePersisted(old)
    expect(result).toEqual({ ok: true, state: valid })
    if (result.ok) {
      expect(result.state.layout.room).toEqual({ ...rectRoom(274, 300, 250), floorTile: { size: 30 } })
      expect(result.state.layout.openings.find((o) => o.kind === 'door')?.wall).toBe('left')
    }
  })

  it('rejects a crossed room', () => {
    const raw = JSON.parse(JSON.stringify(toPersisted(stateWith(richAfter()))))
    const [a, b, c, d] = raw.layout.room.corners
    raw.layout.room.corners = [a, c, b, d]
    expect(parsePersisted(raw)).toEqual({ ok: false, reason: 'invalid' })
  })

  it('rejects a wall reference to a missing corner', () => {
    const raw = JSON.parse(JSON.stringify(toPersisted(stateWith(richAfter()))))
    raw.layout.openings[0].wall = 'north'
    expect(parsePersisted(raw)).toEqual({ ok: false, reason: 'invalid' })
    const item = JSON.parse(JSON.stringify(toPersisted(stateWith(richAfter()))))
    item.layout.items[0].wall.wall = 'north'
    expect(parsePersisted(item)).toEqual({ ok: false, reason: 'invalid' })
  })

  it('runs migrations from older versions', () => {
    const valid = toPersisted(stateWith(richAfter()))
    const { units, ...rest } = asVersion2(valid)
    const old = { ...rest, version: 0, unit: units }
    const chain = {
      ...migrations,
      0: (o: unknown) => {
        const { unit, ...others } = o as { unit: string }
        return { ...others, units: unit, version: 1 }
      },
    }
    expect(parsePersisted(old)).toEqual({ ok: false, reason: 'invalid' })
    expect(parsePersisted(old, chain)).toEqual({ ok: true, state: valid })
  })
})

describe('patio doors in files', () => {
  it('keeps a patio door, and refuses one without its open half', () => {
    const persisted = toPersisted(stateWith(patioRoom('end')))
    expect(parsePersisted(JSON.parse(JSON.stringify(persisted)))).toMatchObject({ ok: true, state: { layout: { openings: [{ kind: 'patio', opens: 'end' }] } } })
    const broken = JSON.parse(JSON.stringify(persisted))
    delete broken.layout.openings[0].opens
    expect(parsePersisted(broken)).toEqual({ ok: false, reason: 'invalid' })
  })
})
