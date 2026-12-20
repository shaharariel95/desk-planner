import { describe, expect, it } from 'vitest'
import type { Layout, Room } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { doorChecks } from './doorSwing'
import { demoAfter, demoBefore, lRoom, testItem } from './testLayouts'

function find(layout: Layout, prefix: string) {
  const r = doorChecks(resolveScene(layout)).find((c) => c.id.startsWith(prefix))
  if (!r) {
    throw new Error(`no ${prefix} result`)
  }
  return r
}

describe('door swing', () => {
  it('stops at a wall leaning over the door, and names that wall', () => {
    const room: Room = {
      corners: [
        { id: 'k0', name: 'Back wall', x: 0, y: 0 },
        { id: 'k1', name: 'Slope wall', x: 300, y: 0 },
        { id: 'k2', name: 'Left wall', x: 0, y: 300 },
      ],
      height: 250,
    }
    const door = { kind: 'door' as const, id: 'd', wall: 'k0', offset: 200, width: 80, height: 200, hinge: 'start' as const, swing: 'in' as const }
    const layout = { ...demoBefore(), room, items: [], workstations: [], wallFeatures: [], openings: [door] }
    const r = find(layout, 'door-swing:')
    // The tip (200 + 80 cos θ, 80 sin θ) meets x + y = 300 at θ = asin(1.25 / √2) − 45°.
    expect(r.value).toBeCloseTo((Math.asin(1.25 / Math.SQRT2) * 180) / Math.PI - 45, 1)
    expect(r.message).toContain('Slope wall stops it')
  })

  it('stops on the drawer unit in the demo "before" room', () => {
    const r = find(demoBefore(), 'door-swing:')
    expect(r.value).toBeCloseTo(81.8, 1)
    expect(r.unit).toBe('deg')
    expect(r.status).toBe('warn')
    expect(r.message).toContain('Drawer unit')
    expect(r.involves).toContain('drawer')
  })

  it('opens fully with 21 cm to spare in the demo "after" room', () => {
    const r = find(demoAfter(), 'door-swing:')
    expect(r.value).toBe(90)
    expect(r.status).toBe('pass')
    expect(r.message).toContain('21 cm')
  })

  it('fails when the door cannot open at all', () => {
    const l = { ...demoAfter(), items: [testItem({ id: 'box', label: 'Box', x: 0, y: 40, w: 30, d: 30 })] }
    const r = find(l, 'door-swing:')
    expect(r.value).toBe(0)
    expect(r.status).toBe('fail')
  })

  it('ignores rugs and items mounted above the door', () => {
    const l = {
      ...demoAfter(),
      items: [
        testItem({ id: 'rug', layer: 'rug', x: 20, y: 20, w: 100, d: 100, h: 1 }),
        testItem({ id: 'shelf', layer: 'wall', w: 80, d: 25, h: 3, wall: { wall: 'back', offset: 10, z: 210 } }),
      ],
    }
    expect(find(l, 'door-swing:').value).toBe(90)
  })

  it('passes out-swing doors without a swing check inside the room', () => {
    const l: Layout = { ...demoBefore(), openings: [{ kind: 'door', id: 'door', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'out' }] }
    expect(find(l, 'door-swing:').status).toBe('pass')
  })
})

describe('door passage', () => {
  it('gives the clear width through the doorway at the max angle', () => {
    const r = find(demoBefore(), 'door-passage:')
    expect(r.value).toBeCloseTo(84.0, 0)
    expect(r.status).toBe('pass')
  })

  it('is the full door width when the door opens fully', () => {
    expect(find(demoAfter(), 'door-passage:').value).toBeCloseTo(98)
  })
})

describe('corner doors', () => {
  it('lets two doors whose closed tips meet in a corner both open fully', () => {
    const l: Layout = {
      ...demoAfter(),
      items: [],
      openings: [
        { kind: 'door', id: 'a', wall: 'back', offset: 0, width: 98, height: 200, hinge: 'end', swing: 'in' },
        { kind: 'door', id: 'b', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'start', swing: 'in' },
      ],
    }
    const swings = doorChecks(resolveScene(l)).filter((c) => c.id.startsWith('door-swing:'))
    expect(swings.map((s) => s.value)).toEqual([90, 90])
  })
})

describe('door swing overlap', () => {
  it('warns when two door swings overlap', () => {
    const l: Layout = {
      ...demoAfter(),
      items: [],
      openings: [
        { kind: 'door', id: 'a', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'in' },
        { kind: 'door', id: 'b', wall: 'back', offset: 20, width: 90, height: 200, hinge: 'start', swing: 'in' },
      ],
    }
    const overlap = doorChecks(resolveScene(l)).find((c) => c.id.startsWith('door-overlap:'))
    expect(overlap?.status).toBe('warn')
    expect(overlap?.involves).toEqual(['a', 'b'])
  })
})

describe('door wording on any outline', () => {
  it('names a door by its wall, keeping "Wall 4" capitalised inside a sentence', () => {
    const door = (id: string, wall: string, offset: number) =>
      ({ kind: 'door', id, wall, offset, width: 80, height: 200, hinge: 'start', swing: 'in' }) as const
    const l: Layout = { ...demoBefore(), room: lRoom(), items: [], openings: [door('a', 'c3', 10), door('b', 'c4', 10)] }
    const checks = doorChecks(resolveScene(l))
    expect(checks.map((c) => c.title)).toContain('Door on Wall 4: opening angle')
    expect(checks.find((c) => c.id.startsWith('door-overlap:'))?.message).toBe(
      'The door on Wall 4 and the door on the front wall swing through the same floor space, so they can hit each other.',
    )
  })
})
