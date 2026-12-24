import { describe, expect, it } from 'vitest'
import { pointInPolygon, roomPolygon } from '../geometry/polygon'
import { resolveScene } from '../scene/resolveScene'
import { rectRoom } from '../walls'
import { corridorRoom, demoAfterWs, lRoom, patioRoom, testItem } from './testLayouts'
import { walkwayChecks } from './walkway'

const bed = testItem({ id: 'bed', kind: 'bed-single', label: 'Single bed', x: 50, y: 0, w: 200, d: 90, h: 50 })

describe('walkway', () => {
  it('finds the 70 cm gap between two wardrobes as the bottleneck', () => {
    const layout = corridorRoom([
      bed,
      testItem({ id: 'w1', x: 0, y: 160, w: 115, d: 60, h: 200 }),
      testItem({ id: 'w2', x: 185, y: 160, w: 115, d: 60, h: 200 }),
    ])
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.value).toBeGreaterThanOrEqual(65)
    expect(r?.value).toBeLessThanOrEqual(75)
    expect(r?.status).toBe('warn')
    expect(r?.message).toContain('Single bed')
  })

  it('fails with no path when the target is walled off', () => {
    const layout = corridorRoom([bed, testItem({ id: 'wall', x: 0, y: 150, w: 300, d: 60, h: 200 })])
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.status).toBe('fail')
    expect(r?.value).toBe(0)
    expect(r?.message).toContain('No path')
  })

  it('adds the strip behind a workstation chair as a walkway target', () => {
    const results = walkwayChecks(resolveScene(demoAfterWs()))
    const chair = results.find((r) => r.id.endsWith(':ws#chair'))
    expect(chair?.status).toBe('pass')
    expect(chair?.title).toContain('Chair at Workstation')
  })

  it('finds the walkway past a turned item that a straight box would block', () => {
    const side = 70 * Math.SQRT2
    const layout = (diamond: ReturnType<typeof testItem>) =>
      corridorRoom([bed, testItem({ id: 'w', x: 0, y: 200, w: 140, d: 50, h: 200 }), diamond])
    const turned = walkwayChecks(resolveScene(layout(testItem({ id: 'd', x: 150, y: 90, w: side, d: side, h: 200, rotation: 45 }))))[0]
    const straight = walkwayChecks(resolveScene(layout(testItem({ id: 'd', x: 150, y: 90, w: 140, d: 140, h: 200 }))))[0]
    expect(straight?.value).toBeLessThan(15)
    expect(turned?.value).toBeGreaterThan(25)
  })

  it('names which side of a bed it means, by the wall that side faces, when both sides are open', () => {
    const queen = { id: 'bed', kind: 'bed-queen' as const, label: 'Queen bed', y: 0, w: 160, d: 200, h: 50 }
    const middle = walkwayChecks(resolveScene(corridorRoom([testItem({ ...queen, x: 70 })])))
    expect(middle.map((c) => c.title)).toEqual([
      'Walkway: Door on the front wall to Queen bed (side facing the left wall)',
      'Walkway: Door on the front wall to Queen bed (side facing the right wall)',
    ])
    expect(middle[0]!.message).toContain('to the Queen bed (side facing the left wall):')
    const corner = walkwayChecks(resolveScene(corridorRoom([testItem({ ...queen, x: 0 })])))
    expect(corner.map((c) => c.title)).toEqual(['Walkway: Door on the front wall to Queen bed'])
  })

  it('does not route through the bed to reach its far side', () => {
    const layout = corridorRoom([
      testItem({ id: 'bed', kind: 'bed-queen', label: 'Queen bed', x: 0, y: 0, w: 160, d: 200, h: 50 }),
      testItem({ id: 'w', x: 160, y: 150, w: 140, d: 60, h: 200 }),
    ])
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.status).toBe('fail')
    expect(r?.value).toBe(0)
  })

  it('checks a large furnished room quickly enough to run on every edit', () => {
    const beds = [0, 1, 2, 3].map((i) =>
      testItem({ id: `bed${i}`, kind: 'bed-single', label: 'Single bed', x: 50 + i * 230, y: 0, w: 90, d: 200, h: 50 }),
    )
    const boxes = Array.from({ length: 16 }, (_, i) =>
      testItem({ id: `box${i}`, x: 40 + (i % 4) * 240, y: 350 + Math.floor(i / 4) * 150, w: 60, d: 60, h: 100 }),
    )
    const layout = {
      ...corridorRoom([...beds, ...boxes]),
      room: rectRoom(1000, 1000, 250),
      openings: [
        { kind: 'door' as const, id: 'd1', wall: 'front' as const, offset: 100, width: 80, height: 200, hinge: 'start' as const, swing: 'in' as const },
        { kind: 'door' as const, id: 'd2', wall: 'left' as const, offset: 100, width: 80, height: 200, hinge: 'start' as const, swing: 'in' as const },
      ],
    }
    const scene = resolveScene(layout)
    const t0 = performance.now()
    const results = walkwayChecks(scene)
    expect(results.length).toBeGreaterThan(10)
    expect(performance.now() - t0).toBeLessThan(500)
  })

  it('walks round the corner of an L and finds its bottleneck on the floor', () => {
    const layout = {
      ...corridorRoom([]),
      room: lRoom(),
      openings: [
        { kind: 'door' as const, id: 'd1', wall: 'c1', offset: 30, width: 80, height: 200, hinge: 'start' as const, swing: 'out' as const },
        { kind: 'door' as const, id: 'd2', wall: 'c5', offset: 20, width: 80, height: 200, hinge: 'start' as const, swing: 'out' as const },
      ],
    }
    const r = walkwayChecks(resolveScene(layout))[0]
    expect(r?.value).toBeGreaterThan(50)
    expect(r?.value).toBeLessThanOrEqual(150)
    const at = r?.message.match(/at (-?\d+), (-?\d+) cm/)
    expect(at).not.toBeNull()
    expect(pointInPolygon({ x: Number(at?.[1]), y: Number(at?.[2]) }, roomPolygon(lRoom()))).toBe(true)
  })

  it('has no results when there is nothing to walk to', () => {
    expect(walkwayChecks(resolveScene(corridorRoom([])))).toEqual([])
  })
})

describe('walkway from a patio door', () => {
  it('starts from the open half, like an open doorway there', () => {
    const items = [bed]
    const patio = walkwayChecks(resolveScene(patioRoom('start', items)))[0]
    const doorway = patioRoom('start', items)
    doorway.openings = [{ kind: 'opening', id: 'patio', wall: 'back', offset: 60, width: 90, height: 210 }]
    const open = walkwayChecks(resolveScene(doorway))[0]
    expect(patio?.title).toContain('Patio door on the back wall')
    expect(patio?.value).toBe(open?.value)
  })
})
