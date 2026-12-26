import { describe, expect, it } from 'vitest'
import { quadBounds } from '../geometry/shape'
import type { Layout } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { parsePersisted, SCHEMA_VERSION } from '../schema'
import { expandSpec } from './expandSpec'

function layoutOf(spec: unknown): Layout {
  const r = expandSpec(spec)
  if (!r.ok) {
    throw new Error(r.error)
  }
  return r.layout
}

function errorOf(spec: unknown): string {
  const r = expandSpec(spec)
  if (r.ok) {
    throw new Error('expected an error')
  }
  return r.error
}

function boundsOf(layout: Layout, id: string) {
  const b = resolveScene(layout).boxes.find((x) => x.sourceId === id)
  if (!b) {
    throw new Error(`no box ${id}`)
  }
  return quadBounds(b.shape)
}

const room = { width: 400, depth: 300, height: 260 }

describe('expandSpec: room and openings', () => {
  it('builds a rectangular room with the usual wall names', () => {
    const l = layoutOf({ room })
    expect(l.room.corners.map((c) => [c.id, c.x, c.y])).toEqual([
      ['back', 0, 0],
      ['right', 400, 0],
      ['front', 400, 300],
      ['left', 0, 300],
    ])
    expect(l.room.height).toBe(260)
    expect(layoutOf({ room: { width: 300, depth: 300 } }).room.height).toBe(250)
  })

  it('builds a room from corners, naming walls Wall 1, 2… unless names are given', () => {
    const l = layoutOf({ room: { corners: [[0, 0], [300, 0], [300, 150], [150, 150], [150, 300], [0, 300]] } })
    expect(l.room.corners.map((c) => c.name)).toEqual(['Wall 1', 'Wall 2', 'Wall 3', 'Wall 4', 'Wall 5', 'Wall 6'])
    const named = layoutOf({ room: { corners: [[0, 0], [300, 0], [300, 200], [0, 200]], names: ['Window wall'] } })
    expect(named.room.corners[0]!.name).toBe('Window wall')
    expect(named.room.corners[1]!.name).toBe('Wall 2')
  })

  it('fills in door, window, doorway and patio sizes, placed by near edge or anchor', () => {
    const l = layoutOf({
      room,
      doors: [{ wall: 'front', at: 40, swing: 'out' }],
      windows: [{ wall: 'back', at: 'center' }],
      doorways: [{ wall: 'left', at: 'end' }],
      patios: [{ wall: 'right', at: 'start' }],
    })
    expect(l.openings).toEqual([
      { kind: 'door', id: 'door-1', wall: 'front', offset: 40, width: 80, height: 200, hinge: 'start', swing: 'out' },
      { kind: 'window', id: 'window-1', wall: 'back', offset: 150, width: 100, sill: 90, height: 120 },
      { kind: 'opening', id: 'doorway-1', wall: 'left', offset: 210, width: 90, height: 200 },
      { kind: 'patio', id: 'patio-1', wall: 'right', offset: 0, width: 180, height: 210, opens: 'start' },
    ])
  })

  it('fills in sockets, switches, radiators and pipes, a pipe running to the ceiling', () => {
    const l = layoutOf({ room, features: [{ kind: 'socket', wall: 'back', at: 20 }, { kind: 'pipe', wall: 'left', at: 'start' }] })
    expect(l.wallFeatures).toEqual([
      { id: 'socket-1', kind: 'socket', wall: 'back', offset: 20, width: 8, z: 30, height: 8, protrusion: 1 },
      { id: 'pipe-1', kind: 'pipe', wall: 'left', offset: 0, width: 4, z: 0, height: 260, protrusion: 4 },
    ])
  })

  it('finds a wall by id, by name, by its short name, or as Wall n', () => {
    const corners = [[0, 0], [300, 0], [300, 200], [0, 200]]
    const l = layoutOf({ room: { corners, names: ['Window wall'] }, windows: [{ wall: 'window wall' }, { wall: 'Wall 3' }, { wall: 'window' }] })
    expect(l.openings.map((o) => o.wall)).toEqual(['c0', 'c2', 'c0'])
  })
})

describe('expandSpec: furniture against a wall', () => {
  it('stands an item with its back to the wall, facing into the room, from the near edge', () => {
    const l = layoutOf({ room, items: [{ id: 'bed', kind: 'bed-double', wall: 'left', at: 20 }] })
    expect(l.items[0]).toMatchObject({ kind: 'bed-double', label: 'Double bed', rotation: 270, w: 140, d: 200 })
    expect(boundsOf(l, 'bed')).toEqual({ x: 0, y: 140, w: 200, d: 140 })
  })

  it('centres by default and places at the start or end of the wall', () => {
    const l = layoutOf({
      room,
      items: [
        { id: 'a', kind: 'wardrobe', wall: 'back' },
        { id: 'b', kind: 'bookshelf', wall: 'back', at: 'start' },
        { id: 'c', kind: 'bookshelf', wall: 'back', at: 'end', gap: 5 },
      ],
    })
    expect(boundsOf(l, 'a')).toEqual({ x: 150, y: 0, w: 100, d: 60 })
    expect(boundsOf(l, 'b')).toEqual({ x: 0, y: 0, w: 80, d: 30 })
    expect(boundsOf(l, 'c')).toEqual({ x: 320, y: 5, w: 80, d: 30 })
  })

  it('stands an item beside another on the same wall, right by default', () => {
    const l = layoutOf({
      room,
      items: [
        { id: 'bed', kind: 'bed', wall: 'back', at: 100 },
        { kind: 'nightstand', beside: 'bed', side: 'left' },
        { kind: 'nightstand', beside: 'bed', gap: 2 },
      ],
    })
    expect(boundsOf(l, 'nightstand-1')).toEqual({ x: 55, y: 0, w: 45, d: 40 })
    expect(boundsOf(l, 'nightstand-2')).toEqual({ x: 242, y: 0, w: 45, d: 40 })
  })

  it('stands a desk under a window and a sofa opposite it, centred on it', () => {
    const l = layoutOf({
      room,
      windows: [{ id: 'win', wall: 'back', at: 50 }],
      desks: [{ under: 'win', width: 120 }],
      items: [{ id: 'sofa', kind: 'sofa', opposite: 'win' }],
    })
    expect(l.workstations[0]!.placement).toEqual({ x: 40, y: 0, rotation: 0 })
    expect(boundsOf(l, 'sofa')).toEqual({ x: 0, y: 210, w: 200, d: 90 })
  })

  it('places something beside an entry listed after it, a desk included', () => {
    const l = layoutOf({ room, items: [{ kind: 'drawer-unit', beside: 'desk', side: 'left' }], desks: [{ wall: 'back', at: 100 }] })
    expect(boundsOf(l, 'drawer-unit-1')).toEqual({ x: 60, y: 0, w: 40, d: 50 })
  })

  it('refers to something by its kind when there is only one of it', () => {
    const l = layoutOf({ room, doors: [{ wall: 'front', at: 20 }], items: [{ kind: 'armchair', opposite: 'door' }] })
    expect(boundsOf(l, 'armchair-1').y).toBe(0)
  })

  it('puts a free item by its centre, turned as asked', () => {
    const l = layoutOf({ room, items: [{ id: 'rug', kind: 'rug', x: 200, y: 150, rotation: 90 }] })
    expect(l.items[0]).toMatchObject({ x: 85, y: 70, rotation: 90, layer: 'rug' })
  })

  it('takes sizes and labels from the spec over the catalogue', () => {
    const l = layoutOf({ room, items: [{ kind: 'wardrobe', label: 'Tall wardrobe', w: 120, h: 230, wall: 'right' }] })
    expect(l.items[0]).toMatchObject({ label: 'Tall wardrobe', w: 120, d: 60, h: 230 })
  })
})

describe('expandSpec: wall items', () => {
  it('hangs an item on a wall at the catalogue height unless z is given', () => {
    const l = layoutOf({ room, items: [{ kind: 'tv', wall: 'left', at: 100 }, { kind: 'picture', wall: 'back', at: 0, z: 120 }] })
    expect(l.items[0]!.wall).toEqual({ wall: 'left', offset: 100, z: 150 })
    expect(l.items[1]!.wall).toEqual({ wall: 'back', offset: 0, z: 120 })
  })

  it('hangs a picture above a bed, centred on it, 30 cm over its top', () => {
    const l = layoutOf({ room, items: [{ id: 'bed', kind: 'bed', wall: 'back', at: 100 }, { kind: 'picture', above: 'bed' }] })
    expect(l.items[1]!.wall).toEqual({ wall: 'back', offset: 140, z: 80 })
  })
})

describe('expandSpec: desks', () => {
  it('builds a desk with its monitors, computers and chair, its back to the wall', () => {
    const l = layoutOf({
      room,
      desks: [{ wall: 'back', width: 160, depth: 80, monitors: [27, 'dell-u2724d', { size: 32, arm: true }], computers: ['tower', 'laptop'] }],
    })
    const ws = l.workstations[0]!
    expect(ws.placement).toEqual({ x: 120, y: 0, rotation: 0 })
    expect(ws.desk).toMatchObject({ width: 160, depth: 80, height: 74 })
    expect(ws.monitors.map((m) => [m.catalogueId ?? m.custom?.diagonalIn, m.mount])).toEqual([
      ['dell-u2724d', 'stand'],
      ['dell-u2724d', 'stand'],
      [32, 'arm'],
    ])
    expect(ws.computers.map((c) => [c.kind, c.label])).toEqual([
      ['tower', 'Computer 1'],
      ['laptop', 'Computer 2'],
    ])
    expect(ws.chair).not.toBeNull()
  })

  it('makes a standing desk adjustable, and leaves the chair out when asked', () => {
    const ws = layoutOf({ room, desks: [{ wall: 'right', standing: true, chair: false }] }).workstations[0]!
    expect(ws.desk.height).toEqual({ min: 65, max: 125 })
    expect(ws.desk.legs.type).toBe('sitstand')
    expect(ws.chair).toBeNull()
    expect(ws.placement.rotation).toBe(90)
  })

  it('turns a monitor towards the person, in whole degrees up to 60', () => {
    const angles = (monitors: unknown[]) => layoutOf({ room, desks: [{ wall: 'back', monitors }] }).workstations[0]!.monitors.map((m) => m.angle)
    expect(angles([27, { size: 27, angle: 35 }, { model: 'dell-u2724d', angle: 12.6 }, { size: 40, angle: 0 }])).toEqual([undefined, 35, 13, undefined])
    expect(errorOf({ room, desks: [{ wall: 'back', monitors: [{ size: 27, angle: 90 }] }] })).toContain('desks[0].monitors[0]')
  })

  it('takes the desk material and a standing desk range', () => {
    const ws = layoutOf({ room, desks: [{ wall: 'back', material: 'plywood', standing: { lowest: 60 } }] }).workstations[0]!
    expect(ws.desk.material).toBe('plywood')
    expect(ws.desk.height).toEqual({ min: 60, max: 125 })
    expect(ws.desk.legs.type).toBe('sitstand')
    expect(layoutOf({ room, desks: [{ wall: 'back', standing: { lowest: 70, highest: 120 } }] }).workstations[0]!.desk.height).toEqual({ min: 70, max: 120 })
    expect(layoutOf({ units: 'in', room: { width: 120, depth: 120 }, desks: [{ wall: 'back', standing: { lowest: 24 } }] }).workstations[0]!.desk.height).toEqual({ min: 61, max: 125 })
    expect(errorOf({ room, desks: [{ wall: 'back', standing: { lowest: 130 } }] })).toBe("desks[0]: the standing desk's lowest height (130) must be below its highest (125)")
    expect(errorOf({ room, desks: [{ wall: 'back', material: 'oak' }] })).toContain('desks[0].material')
  })
})

describe('expandSpec: forgiving input', () => {
  it('reads kinds written loosely', () => {
    const l = layoutOf({ room, items: ['Double bed', 'king_bed', 'couch', 'bedside table', 'Wall TV'].map((kind) => ({ kind, wall: 'back' })) })
    expect(l.items.map((i) => i.kind)).toEqual(['bed-double', 'bed-king', 'sofa', 'nightstand', 'tv'])
  })

  it('takes inches and turns them into centimetres', () => {
    const l = layoutOf({ units: 'in', room: { width: 120, depth: 100, height: 96 }, items: [{ kind: 'wardrobe', w: 40, wall: 'back', at: 10 }] })
    expect(l.room.corners[2]).toMatchObject({ x: 304.8, y: 254 })
    expect(l.items[0]).toMatchObject({ w: 101.6, x: 25.4 })
  })

  it('ignores fields it does not know', () => {
    expect(layoutOf({ room, mood: 'cosy', items: [{ kind: 'plant', x: 50, y: 50, colour: 'green' }] }).items).toHaveLength(1)
  })

  it('makes a plan the app itself accepts', () => {
    const layout = layoutOf({
      room,
      doors: [{ wall: 'front', at: 30 }],
      windows: [{ id: 'win', wall: 'back', at: 140 }],
      features: [{ kind: 'socket', wall: 'back', at: 20 }],
      items: [{ id: 'bed', kind: 'bed', wall: 'left', at: 0 }, { kind: 'nightstand', beside: 'bed' }, { kind: 'picture', above: 'bed' }],
      desks: [{ under: 'win', monitors: [27] }],
    })
    expect(parsePersisted({ version: SCHEMA_VERSION, units: 'cm', layout, compare: null, person: { stature: 175, seatHeight: 45, eyeHeightOverride: null, eyeBeyondDeskEdge: 10 }, power: { preset: '230v-16a', ratingW: 3680 } }).ok).toBe(true)
  })
})

describe('expandSpec: errors say what to change', () => {
  it.each([
    [{}, 'room: '],
    [
      { room: { corners: [[0, 0], [300, 0], [300, 200], [290, 200], [290, 300], [0, 300]] } },
      'room.corners: Wall 3 is 10 cm long; every wall must be at least 20 cm',
    ],
    [
      { room: { corners: [[0, 0], [0, 300], [300, 300], [300, 0]] } },
      'room.corners: the corners run anticlockwise; list them clockwise, seen from above with x along the back wall and y into the room',
    ],
    [{ room: { corners: [[0, 0], [100, 100], [100, 0], [0, 100]] } }, 'room.corners: Wall 1 crosses or touches Wall 3'],
    [{ room: { corners: [[0, 0], [200, 0], [100, 0], [100, 100]] } }, 'room.corners: Wall 2 doubles back along Wall 1'],
    [{ room, items: [{ kind: 'piano', x: 1, y: 1 }] }, "items[0]: unknown kind 'piano'"],
    [{ room, doors: [{ wall: 'north' }] }, "doors[0]: no wall 'north' in this room (walls: back, right, front, left)"],
    [{ room, items: [{ kind: 'sofa' }] }, 'items[0] (sofa): say where it goes'],
    [{ room, items: [{ kind: 'nightstand', beside: 'bed' }] }, "items[0] (nightstand): nothing called 'bed'"],
    [
      { room, items: [{ id: 'a', kind: 'plant', beside: 'b' }, { id: 'b', kind: 'plant', beside: 'a' }] },
      "items[0]: 'b' is placed relative to it in turn, so neither can go first",
    ],
    [{ room, items: [{ kind: 'rug', x: 1, y: 1 }, { kind: 'plant', beside: 'rug' }] }, "items[1] (plant): 'rug' isn't against a wall"],
    [{ room, items: [{ kind: 'sofa', above: 'door' }] }, "items[0] (sofa): only wall items go 'above'"],
    [{ room, items: [{ id: 'a', kind: 'bed', wall: 'back' }, { id: 'a', kind: 'bed', wall: 'front' }] }, "items[1]: the id 'a' is already used"],
    [
      { room, items: [{ kind: 'bed', wall: 'back' }, { kind: 'bed', wall: 'front' }, { kind: 'plant', beside: 'bed' }] },
      "items[2] (plant): 'bed' matches 2 things; give them ids and use one",
    ],
  ])('%j → %s', (spec, message) => {
    expect(errorOf(spec)).toContain(message)
  })
})
