import { describe, expect, it } from 'vitest'
import type { Layout, Room } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { collisionChecks } from './collisions'
import { demoAfterWs, demoBefore, demoBeforeWs, lRoom, patioRoom, testItem } from './testLayouts'

function run(layout: Layout) {
  return collisionChecks(resolveScene(layout))
}

describe('workstation collisions', () => {
  it('does not report parts of one workstation against each other', () => {
    expect(run(demoAfterWs()).map((r) => r.id)).toEqual(['collisions'])
    expect(run(demoBeforeWs()).map((r) => r.id)).toEqual(['collisions'])
  })

  it('reports a workstation past the wall once, by its own name', () => {
    const l = demoAfterWs()
    const ws = l.workstations[0]
    if (!ws) {
      throw new Error('no workstation')
    }
    const out = run({ ...l, workstations: [{ ...ws, placement: { ...ws.placement, x: 200 } }] }).filter((r) => r.id.startsWith('outside:'))
    expect(out.map((r) => r.id)).toEqual(['outside:ws'])
    expect(out[0]?.title).toBe('Workstation is outside the room')
  })

  it('reports a wardrobe overlapping the desk with distinct ids per part', () => {
    const l = demoAfterWs()
    const results = run({ ...l, items: [testItem({ id: 'w', label: 'Wardrobe', x: 200, y: 20, w: 60, d: 60, h: 200 })] })
    const ids = results.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(results.some((r) => r.involves.includes('ws') && r.involves.includes('w'))).toBe(true)
  })
})

describe('collisions', () => {
  it('reports a single pass when the touching drawer and desk do not overlap', () => {
    const results = run(demoBefore())
    expect(results).toHaveLength(1)
    expect(results[0]?.status).toBe('pass')
  })

  it('fails with the overlap amount', () => {
    const l = { ...demoBefore(), items: [testItem({ id: 'a', x: 0, y: 100, w: 50, d: 50 }), testItem({ id: 'b', x: 40, y: 100, w: 50, d: 50 })] }
    const r = run(l).find((c) => c.status === 'fail')
    expect(r?.value).toBe(10)
    expect(r?.involves).toEqual(['a', 'b'])
  })

  it('does not report items at different heights', () => {
    const l = {
      ...demoBefore(),
      items: [
        testItem({ id: 'bed', x: 0, y: 100, w: 140, d: 200, h: 50 }),
        testItem({ id: 'pic', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'left', offset: 0, z: 150 } }),
      ],
    }
    expect(run(l).every((c) => c.status === 'pass')).toBe(true)
  })

  it('fails when an item sticks out of the room', () => {
    const l = { ...demoBefore(), items: [testItem({ id: 'bed', x: 150, y: 50, w: 140, d: 200 })] }
    const r = run(l).find((c) => c.id === 'outside:bed')
    expect(r?.status).toBe('fail')
    expect(r?.value).toBe(16)
  })

  it('does not report a turned item whose straight box overlaps but whose shape does not', () => {
    const half = 30 * Math.SQRT2
    const l = {
      ...demoBefore(),
      items: [
        testItem({ id: 'diamond', x: 100, y: 100, rotation: 45, w: 60, d: 60 }),
        testItem({ id: 'box', x: 100 + 2 * half - 5, y: 100 + 2 * half - 5, w: 30, d: 30 }),
      ],
    }
    expect(run(l).some((c) => c.id.startsWith('collision:'))).toBe(false)
  })

  it('reports a turned item sticking out by its corner', () => {
    const l = { ...demoBefore(), items: [testItem({ id: 'diamond', x: -5, y: 100, rotation: 45, w: 60, d: 60 })] }
    expect(run(l).find((c) => c.id === 'outside:diamond')?.value).toBe(5)
  })

  it('fails when furniture blocks a doorway', () => {
    const l = { ...demoBefore(), items: [testItem({ id: 'box', x: 0, y: 200, w: 30, d: 30 })], openings: [{ kind: 'door' as const, id: 'd', wall: 'left' as const, offset: 50, width: 80, height: 200, hinge: 'start' as const, swing: 'out' as const }] }
    const r = run(l).find((c) => c.id === 'collision:box:d')
    expect(r?.status).toBe('fail')
  })

  it('reports the inside corner of an L poking into an item', () => {
    const diamond = testItem({ id: 'd', x: 145 - 55, y: 90, w: 110 / Math.SQRT2, d: 110 / Math.SQRT2, rotation: 45 })
    const out = run({ ...demoBefore(), room: lRoom(), openings: [], items: [diamond] }).find((c) => c.id === 'outside:d')
    expect(out?.value).toBeCloseTo(31.8, 1)
  })

  it('passes an item flush with both walls of an inside corner', () => {
    const tucked = testItem({ id: 't', x: 100, y: 100, w: 50, d: 50 })
    const results = run({ ...demoBefore(), room: lRoom(), openings: [], items: [tucked] })
    expect(results.map((r) => r.id)).toEqual(['collisions'])
  })

  it('measures a box against a radiator on an angled wall', () => {
    const room: Room = {
      corners: [
        { id: 'k0', name: 'Wall 1', x: 0, y: 0 },
        { id: 'k1', name: 'Wall 2', x: 400, y: 400 },
        { id: 'k2', name: 'Wall 3', x: 0, y: 400 },
      ],
      height: 250,
    }
    const s = Math.SQRT1_2
    const boxAt = (gap: number): Layout => {
      const along = 40 + 40
      const out = 10 + 20 + gap
      const centre = { x: along * s - out * s, y: along * s + out * s }
      const half = (120 * s) / 2
      return {
        ...demoBefore(),
        room,
        openings: [],
        wallFeatures: [{ kind: 'radiator', id: 'rad', wall: 'k0', offset: 40, width: 80, height: 60, protrusion: 10, z: 10 }],
        items: [testItem({ id: 'box', x: centre.x - half, y: centre.y - half, w: 80, d: 40, h: 50, rotation: 45 })],
      }
    }
    const overlap = (l: Layout) => run(l).find((c) => c.id === 'collision:rad:box' || c.id === 'collision:box:rad')
    expect(overlap(boxAt(0))).toBeUndefined()
    expect(overlap(boxAt(-3))?.value).toBeCloseTo(3, 1)
  })

  it('fails when a wall item overlaps a window', () => {
    const l: Layout = {
      ...demoBefore(),
      items: [testItem({ id: 'tv', layer: 'wall', w: 120, d: 7, h: 70, wall: { wall: 'right', offset: 100, z: 100 } })],
      openings: [{ kind: 'window', id: 'win', wall: 'right', offset: 150, width: 100, sill: 90, height: 120 }],
    }
    expect(run(l).find((c) => c.id === 'collision:tv:win')?.status).toBe('fail')
  })
})

describe('patio door collisions', () => {
  it('counts the fixed half as solid', () => {
    const wardrobe = testItem({ id: 'w', label: 'Wardrobe', x: 170, y: 0, w: 60, d: 60, h: 200 })
    const hit = run(patioRoom('start', [wardrobe])).find((r) => r.involves.includes('patio') && r.involves.includes('w'))
    expect(hit?.status).toBe('fail')
    expect(hit?.title).toContain('Patio door on the back wall')
  })
})
