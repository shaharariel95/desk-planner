import { describe, expect, it } from 'vitest'
import type { Layout, Workstation } from '../model'
import { localPointToRoom } from '../scene/frame'
import { resolveScene } from '../scene/resolveScene'
import { roomBounds } from '../walls'
import { customMonitor, demoAfterWs, demoBeforeWs, testItem, testWorkstation } from './testLayouts'
import { workstationChecks } from './workstation'

function onlyWs(layout: Layout): Workstation {
  const ws = layout.workstations[0]
  if (!ws) {
    throw new Error('no workstation')
  }
  return ws
}

function withWs(layout: Layout, patch: Partial<Workstation>): Layout {
  return { ...layout, workstations: [{ ...onlyWs(layout), ...patch }] }
}

function check(layout: Layout, id: string) {
  return workstationChecks(resolveScene(layout)).find((r) => r.id === id)
}

const tower = (id: string, h: number, w = 22) => ({ id, kind: 'tower' as const, label: id, w, d: 45, h, place: 'under-left' as const })

describe('legroom', () => {
  it('measures 75 cm between the left leg and the inner tower in the demo after', () => {
    const r = check(demoAfterWs(), 'legroom:ws')
    expect(r).toMatchObject({ value: 75, status: 'pass' })
    expect(r?.message).toBe('75 cm free between the left leg and Tower 2.')
  })

  it('is 0 and fails, never negative, when towers fill the space at the chair', () => {
    const layout = withWs(demoAfterWs(), { computers: [tower('a', 45, 50), tower('b', 45, 50), tower('c', 45, 50)], monitors: [] })
    expect(check(layout, 'legroom:ws')).toMatchObject({ value: 0, status: 'fail' })
  })

  it('counts the widest free stretch when there is no chair', () => {
    const layout = withWs(demoAfterWs(), { chair: null })
    expect(check(layout, 'legroom:ws')?.value).toBe(75)
  })
})

describe('under the desk', () => {
  it('fails a 72 cm tower under a 74 cm desk with a 2.5 cm top', () => {
    const layout = withWs(demoAfterWs(), { computers: [tower('big', 72)] })
    expect(check(layout, 'under-desk:ws:big')).toMatchObject({ value: -0.5, status: 'fail' })
  })

  it('passes a 48 cm tower', () => {
    expect(check(demoAfterWs(), 'under-desk:ws:t1')?.status).toBe('pass')
  })

  it('warns when a sit-stand desk at its lowest leaves less than knee clearance', () => {
    const ws = onlyWs(demoAfterWs())
    const layout = withWs(demoAfterWs(), { desk: { ...ws.desk, height: { min: 62, max: 125 } } })
    expect(check(layout, 'knee:ws')).toMatchObject({ value: 59.5, status: 'warn' })
    expect(check(demoAfterWs(), 'knee:ws')?.status).toBe('pass')
  })
})

describe('monitor fit', () => {
  it('warns about the 9 cm overhang on the left in the demo before', () => {
    const r = check(demoBeforeWs(), 'monitor-fit:ws')
    expect(r).toMatchObject({ value: 9, status: 'warn' })
    expect(r?.message).toContain('left')
  })

  it('warns at 10 cm past each side and fails at 11', () => {
    const wide = (w: number) => [{ id: 'm', custom: customMonitor('Wide', 49, w), mount: 'stand' as const, orientation: 'landscape' as const }]
    expect(check(withWs(demoAfterWs(), { monitors: wide(175) }), 'monitor-fit:ws')).toMatchObject({ value: 10, status: 'warn' })
    expect(check(withWs(demoAfterWs(), { monitors: wide(177) }), 'monitor-fit:ws')).toMatchObject({ value: 11, status: 'fail' })
  })

  it('fails when a stand base is deeper than the desk', () => {
    const ws = onlyWs(demoAfterWs())
    const deep = { ...customMonitor('Deep', 27, 61), stand: { baseD: 30, minTop: 40, maxTop: 52, weight: 2 } }
    const layout = withWs(demoAfterWs(), {
      desk: { ...ws.desk, depth: 25, legs: { ...ws.desk.legs, depth: 15 } },
      monitors: [{ id: 'm', custom: deep, mount: 'stand', orientation: 'landscape' }],
    })
    expect(check(layout, 'monitor-depth:ws')?.status).toBe('fail')
  })
})

describe('chair pull-out', () => {
  it('passes 220 cm to the front wall in the demo after', () => {
    expect(check(demoAfterWs(), 'chair-pullout:ws')).toMatchObject({ value: 220, status: 'pass' })
  })

  it('warns with a wardrobe 85 cm in front of the desk', () => {
    const layout = { ...demoAfterWs(), items: [testItem({ id: 'w', label: 'Wardrobe', x: 119, y: 165, w: 155, d: 60, h: 200 })] }
    const r = check(layout, 'chair-pullout:ws')
    expect(r).toMatchObject({ value: 85, status: 'warn' })
    expect(r?.involves).toEqual(['ws', 'w'])
  })

  it('measures a turned workstation chair pull-out to the wall along its turned facing', () => {
    const layout = withWs(demoAfterWs(), { placement: { x: 60, y: 60, rotation: 30 } })
    const scene = resolveScene(layout)
    const ws = scene.workstations[0]!
    const chair = ws.chair!
    const ends = [chair.x, chair.x + chair.w].map((x) => localPointToRoom(ws, { x, y: ws.desk.depth }))
    const facing = { x: -Math.sin(Math.PI / 6), y: Math.cos(Math.PI / 6) }
    const toWall = (p: { x: number; y: number }) =>
      Math.min((roomBounds(scene.room).d - p.y) / facing.y, p.x / -facing.x)
    const expected = Math.round(Math.min(...ends.map(toWall)) * 10) / 10
    expect(check(layout, 'chair-pullout:ws')?.value).toBeCloseTo(expected, 1)
  })

  it('measures toward the user when the desk is rotated', () => {
    const ws = onlyWs(demoAfterWs())
    const layout = withWs(demoAfterWs(), { placement: { x: 194, y: 50, rotation: 90 } })
    expect(check(layout, 'chair-pullout:ws')?.value).toBe(194)
    expect(ws.placement.rotation).toBe(0)
  })
})

describe('empty workstation', () => {
  it('skips monitor and chair checks without throwing', () => {
    const layout = { ...demoAfterWs(), workstations: [testWorkstation({ placement: { x: 50, y: 0, rotation: 0 } })] }
    const ids = workstationChecks(resolveScene(layout)).map((r) => r.id)
    expect(ids).toContain('legroom:ws')
    expect(ids.some((i) => i.startsWith('monitor-fit') || i.startsWith('chair-pullout'))).toBe(false)
  })
})
