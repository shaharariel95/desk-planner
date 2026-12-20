import { describe, expect, it } from 'vitest'
import { initialEditorState } from '../state/reducer'
import type { EditorState } from '../state/actions'
import { demoAfterWs, demoBeforeWs } from './checks/testLayouts'
import type { Layout } from './model'
import { MAX_ITEMS, MAX_LENGTH_CM, migrations, parsePersisted, SCHEMA_VERSION, toPersisted } from './schema'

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
    room.room.width = MAX_LENGTH_CM + 1
    expect(parsePersisted(toPersisted(stateWith(room)))).toEqual({ ok: false, reason: 'invalid' })
    const crowded = richAfter()
    crowded.items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ ...richAfter().items[1]!, id: `rug-${i}` }))
    expect(parsePersisted(toPersisted(stateWith(crowded)))).toEqual({ ok: false, reason: 'invalid' })
    const biggest = richAfter()
    biggest.room = { width: MAX_LENGTH_CM, depth: MAX_LENGTH_CM, height: 250 }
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

  it('opens a version-1 file unchanged apart from its version', () => {
    const valid = toPersisted(stateWith(richAfter()))
    expect(valid.layout.items.some((i) => i.rotation === 90)).toBe(true)
    expect(parsePersisted({ ...valid, version: 1 })).toEqual({ ok: true, state: valid })
  })

  it('runs migrations from older versions', () => {
    const valid = toPersisted(stateWith(richAfter()))
    const { units, ...rest } = valid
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
