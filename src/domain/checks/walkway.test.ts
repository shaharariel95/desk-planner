import { describe, expect, it } from 'vitest'
import { pointInPolygon, roomPolygon } from '../geometry/polygon'
import { turnedBounds, turnPoint } from '../geometry/shape'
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

describe('walkway to a bed', () => {
  /** An 800 × 800 room with a door at the front left, and items given by their centre. */
  const bigRoom = (items: ReturnType<typeof testItem>[]) => ({
    ...corridorRoom(items),
    room: rectRoom(800, 800, 250),
    openings: [{ kind: 'door' as const, id: 'door', wall: 'front' as const, offset: 650, width: 100, height: 200, hinge: 'start' as const, swing: 'in' as 'in' | 'out' }],
  })
  const centred = (id: string, cx: number, cy: number, w: number, d: number, rotation = 0) => {
    const bounds = turnedBounds(w, d, rotation)
    return testItem({ id, x: cx - bounds.w / 2, y: cy - bounds.d / 2, w, d, h: 200, rotation })
  }
  const single = (rotation = 0) => ({ ...centred('bed', 400, 400, 90, 200, rotation), kind: 'bed-single' as const, label: 'Single bed', h: 50 })
  /** Something as long as the bed, `gap` cm from its left (-1) or right (1) side and turned with it. */
  const beside = (id: string, side: -1 | 1, gap: number, rotation = 0) => {
    const off = turnPoint({ x: side * (45 + gap + 30), y: 0 }, rotation)
    return centred(id, 400 + off.x, 400 + off.y, 60, 200, rotation)
  }
  const statuses = (items: ReturnType<typeof testItem>[]) => walkwayChecks(resolveScene(bigRoom(items))).map((c) => c.status)

  it.each([0, 15, 30, 45, 90, 200])('passes on both sides when the bed stands alone, turned %i°', (rotation) => {
    expect(statuses([single(rotation)])).toEqual(['pass', 'pass'])
  })

  it.each([
    [0, 40, 'fail'],
    [0, 55, 'fail'],
    [0, 65, 'warn'],
    [0, 72, 'warn'],
    [0, 85, 'pass'],
    [30, 40, 'fail'],
    [30, 65, 'warn'],
    [30, 85, 'pass'],
    [45, 55, 'fail'],
    [45, 70, 'warn'],
  ] as const)('turned %i°, judges a %i cm gap beside a wardrobe as a %s and leaves the open side passing', (rotation, gap, status) => {
    const results = walkwayChecks(resolveScene(bigRoom([single(rotation), beside('wardrobe', 1, gap, rotation)])))
    const narrow = results.filter((c) => c.status !== 'pass')
    expect(results.map((c) => c.status).sort()).toEqual(['pass', status].sort())
    if (narrow[0]) {
      expect(Math.abs(narrow[0].value! - gap)).toBeLessThanOrEqual(3)
    }
  })

  it.each([
    [40, 'fail'],
    [55, 'fail'],
    [68, 'warn'],
    [80, 'pass'],
  ] as const)('judges a %i cm gap between the bed and a wall as a %s', (gap, status) => {
    const layout = bigRoom([{ ...single(), x: 800 - 90 - gap }])
    expect(walkwayChecks(resolveScene(layout)).map((c) => c.status)).toEqual(['pass', status])
  })

  it('warns on both beds about a 65 cm gap between them', () => {
    const other = { ...single(), id: 'bed2', x: single().x + 90 + 65 }
    expect(statuses([single(), other])).toEqual(['pass', 'warn', 'warn', 'pass'])
  })

  it('counts a narrow point between the foot of the bed and a wall on the way to the far side', () => {
    const layout = bigRoom([{ ...single(), y: 800 - 200 - 50 }, centred('blocker', 400, 275, 60, 550)])
    const far = walkwayChecks(resolveScene(layout))[1]
    expect(far?.status).toBe('fail')
    expect(Math.abs(far!.value! - 50)).toBeLessThanOrEqual(3)
  })

  it('still reports a narrow point elsewhere on the route', () => {
    const swingOut = bigRoom([])
    swingOut.openings[0]!.swing = 'out'
    const layout = { ...swingOut, items: [single(30), centred('w1', 167.5, 620, 335, 60), centred('w2', 602.5, 620, 395, 60)] }
    const results = walkwayChecks(resolveScene(layout))
    expect(results.map((c) => c.status)).toEqual(['warn', 'warn'])
    for (const c of results) {
      expect(c.message).toMatch(/at 3\d\d, (59|6\d|65)\d? cm/)
    }
  })

  it('fails the side that nothing can reach, and only that one', () => {
    const boxedIn = [
      beside('wardrobe', 1, 60),
      centred('head', 475, 270, 180, 60),
      centred('foot', 475, 530, 180, 60),
    ]
    expect(statuses([single(), ...boxedIn])).toEqual(['pass', 'fail'])
    expect(walkwayChecks(resolveScene(bigRoom([single(), ...boxedIn])))[1]?.message).toContain('No path')
  })
})
