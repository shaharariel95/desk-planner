import { describe, expect, it } from 'vitest'
import { defaultWorkstation } from '../../data/workstation'
import { customMonitor, demoAfterWs, demoBeforeWs, testWorkstation } from '../checks/testLayouts'
import type { Rotation, Workstation } from '../model'
import { resolveScene } from './resolveScene'
import { DEFAULT_STAND, layoutWorkstation } from './workstationLayout'

function only(ws: Workstation[] | undefined): Workstation {
  const first = ws?.[0]
  if (!first) {
    throw new Error('no workstation')
  }
  return first
}

function part(ws: ReturnType<typeof layoutWorkstation>, id: string) {
  const p = ws.parts.find((x) => x.id === id)
  if (!p) {
    throw new Error(`no part ${id}`)
  }
  return p
}

describe('layoutWorkstation', () => {
  it('puts legs at the ends and packs towers from the right leg inward', () => {
    const ws = layoutWorkstation(only(demoAfterWs().workstations))
    expect(ws.supports).toEqual([13, 142])
    expect(part(ws, 't1').box).toMatchObject({ x: 115, y: 10, z: 0, w: 22 })
    expect(part(ws, 't2').box).toMatchObject({ x: 91, y: 10, z: 0, w: 22 })
  })

  it('centres the monitor group on the desk centre plus its offset', () => {
    const ws = layoutWorkstation(only(demoBeforeWs().workstations))
    const left = ws.monitors[0]?.panel
    const right = ws.monitors[1]?.panel
    expect(left?.x).toBeCloseTo(-9)
    expect((right?.x ?? 0) + (right?.w ?? 0)).toBeCloseTo(107)
  })

  it('puts the screen plane at the stand base depth, or at the arm setback', () => {
    const before = layoutWorkstation(only(demoBeforeWs().workstations))
    expect((before.monitors[0]?.panel.y ?? 0) + (before.monitors[0]?.panel.d ?? 0)).toBeCloseTo(20)
    const after = layoutWorkstation(only(demoAfterWs().workstations))
    expect((after.monitors[0]?.panel.y ?? 0) + (after.monitors[0]?.panel.d ?? 0)).toBeCloseTo(15)
  })

  it('falls back to a stated default stand for a custom monitor without stand figures', () => {
    const custom = { ...customMonitor('Mine', 24, 54), stand: undefined }
    const ws = layoutWorkstation(testWorkstation({ monitors: [{ id: 'm', custom, mount: 'stand', orientation: 'landscape' }] }))
    expect(ws.monitors[0]?.standAssumed).toBe(true)
    expect(ws.monitors[0]?.stand).toEqual({ minTop: DEFAULT_STAND.minTop, maxTop: DEFAULT_STAND.maxTop })
    expect(Number.isNaN(ws.monitors[0]?.panel.z)).toBe(false)
  })

  it('keeps under-desk parts inside the desk even when they do not fit', () => {
    const computers = [1, 2, 3].map((i) => ({ id: `t${i}`, kind: 'tower' as const, label: `Tower ${i}`, w: 50, d: 45, h: 45, place: 'under-left' as const }))
    const ws = layoutWorkstation(testWorkstation({ computers }))
    for (const p of ws.parts.filter((x) => x.role === 'tower')) {
      expect(p.box.x).toBeGreaterThanOrEqual(0)
      expect(p.box.x + p.box.w).toBeLessThanOrEqual(140)
    }
  })

  it('centres the chair on the seam between two monitors, in front of the desk', () => {
    const ws = layoutWorkstation(only(demoAfterWs().workstations))
    const seam = (ws.monitors[0]?.panel.x ?? 0) + (ws.monitors[0]?.panel.w ?? 0)
    expect((ws.chair?.x ?? 0) + (ws.chair?.w ?? 0) / 2).toBeCloseTo(seam)
    expect(ws.chair?.y).toBe(85)
  })

  it.each(['left', 'right'] as const)('keeps the chair clear of an L-desk wing on the %s', (side) => {
    const base = testWorkstation({ chair: { w: 50, d: 50, seatHeight: 45 } })
    const ws = layoutWorkstation({ ...base, desk: { ...base.desk, shape: 'L', wing: { side, length: 150, depth: 60 } } })
    const wing = part(ws, 'ws:wing').box
    const chair = ws.chair
    expect(chair).not.toBeNull()
    const overlaps = (chair?.x ?? 0) < wing.x + wing.w && wing.x < (chair?.x ?? 0) + (chair?.w ?? 0)
    expect(overlaps).toBe(false)
  })

  it('puts the keyboard in front of the chair and the mouse to its right', () => {
    const ws = { ...defaultWorkstation('w', { x: 0, y: 0 }), keyboard: { w: 44, d: 14, h: 3 }, mouse: { w: 6, d: 11, h: 4 } }
    const laid = layoutWorkstation(ws)
    expect(part(laid, 'w:keyboard')).toMatchObject({ role: 'keyboard', box: { x: 48, y: 70 - 10 - 14, z: 74, w: 44, d: 14, h: 3 } })
    expect(part(laid, 'w:mouse')).toMatchObject({ role: 'mouse', box: { x: 48 + 44 + 8, y: 46 + (14 - 11) / 2, z: 74, w: 6, d: 11, h: 4 } })
  })

  it('keeps a keyboard and mouse wider than the desk inside its ends', () => {
    const base = defaultWorkstation('w', { x: 0, y: 0 })
    const laid = layoutWorkstation({ ...base, desk: { ...base.desk, width: 40 } })
    const kb = part(laid, 'w:keyboard').box
    const mouse = part(laid, 'w:mouse').box
    expect(kb.x).toBeGreaterThanOrEqual(0)
    expect(mouse.x + mouse.w).toBeLessThanOrEqual(40)
  })

  it('keeps the keyboard in front of a chair moved clear of an L-desk wing', () => {
    const base = defaultWorkstation('w', { x: 0, y: 0 })
    const laid = layoutWorkstation({ ...base, desk: { ...base.desk, width: 120, shape: 'L', wing: { side: 'left', length: 140, depth: 60 } } })
    const kb = part(laid, 'w:keyboard').box
    const chair = laid.chair!
    expect(kb.x + kb.w / 2).toBeCloseTo(chair.x + chair.w / 2, 9)
  })

  it('keeps the mouse out of a laptop on the desk', () => {
    const base = defaultWorkstation('w', { x: 0, y: 0 })
    const laptop = { id: 'lap', kind: 'laptop' as const, label: 'Laptop', w: 31, d: 22, h: 2, place: 'desk-right' as const, laptopMode: 'open' as const }
    const laid = layoutWorkstation({ ...base, desk: { ...base.desk, width: 120 }, computers: [laptop] })
    const mouse = part(laid, 'w:mouse').box
    const lap = part(laid, 'lap').box
    expect(mouse.x + mouse.w).toBeLessThanOrEqual(lap.x)
  })

  it('carries the leg type and pattern into the scene', () => {
    const ws = defaultWorkstation('w', { x: 0, y: 0 })
    ws.desk.legs = { ...ws.desk.legs, type: 'panel', pattern: 'holes' }
    expect(layoutWorkstation(ws).desk.legs).toEqual({ type: 'panel', pattern: 'holes' })
    expect(layoutWorkstation(defaultWorkstation('v', { x: 0, y: 0 })).desk.legs).toEqual({ type: 'frame', pattern: 'solid' })
  })

  it('draws no keyboard or mouse when there are none', () => {
    const laid = layoutWorkstation({ ...defaultWorkstation('w', { x: 0, y: 0 }), keyboard: null, mouse: null })
    expect(laid.parts.filter((p) => p.role === 'keyboard' || p.role === 'mouse')).toEqual([])
  })
})

describe('workstation in the scene', () => {
  it.each([0, 90, 180, 270] as Rotation[])('has the same parts at rotation %i, with desk parts inside the footprint', (rotation) => {
    const base = only(demoAfterWs().workstations)
    const turned = { ...base, placement: { x: 40, y: 40, rotation } }
    const scene = resolveScene({ ...demoAfterWs(), workstations: [turned] })
    const sw = scene.workstations[0]
    expect(sw?.parts).toEqual(layoutWorkstation(base).parts)
    const fp = sw?.footprint ?? { x: 0, y: 0, w: 0, d: 0 }
    const inside = scene.boxes.filter((b) => b.workstationId === 'ws' && b.role !== 'chair')
    expect(inside.length).toBeGreaterThan(5)
    for (const b of inside) {
      expect(b.box.x).toBeGreaterThanOrEqual(fp.x - 1e-9)
      expect(b.box.y).toBeGreaterThanOrEqual(fp.y - 1e-9)
      expect(b.box.x + b.box.w).toBeLessThanOrEqual(fp.x + fp.w + 1e-9)
      expect(b.box.y + b.box.d).toBeLessThanOrEqual(fp.y + fp.d + 1e-9)
    }
  })
})
