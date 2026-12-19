import { describe, expect, it } from 'vitest'
import { defaultPerson } from '../../data/workstation'
import type { Layout, MonitorSpec, Person, Workstation } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { ergonomicsChecks } from './ergonomics'
import { customMonitor, demoAfterWs, demoBeforeWs } from './testLayouts'

function withWs(layout: Layout, patch: (ws: Workstation) => Partial<Workstation>): Layout {
  const ws = layout.workstations[0]
  if (!ws) {
    throw new Error('no workstation')
  }
  return { ...layout, workstations: [{ ...ws, ...patch(ws) }] }
}

function check(layout: Layout, id: string, person: Person = defaultPerson()) {
  return ergonomicsChecks(resolveScene(layout, person)).find((r) => r.id === id)
}

function onStand(spec: MonitorSpec): Partial<Workstation> {
  return { monitors: [{ id: 'm', custom: spec, mount: 'stand', orientation: 'landscape' }] }
}

describe('viewing distance', () => {
  it('passes at 75 cm in the demo after', () => {
    expect(check(demoAfterWs(), 'viewing:ws:mL')).toMatchObject({ value: 75, status: 'pass' })
  })

  it('tells two identical monitors apart by their number', () => {
    const titles = ergonomicsChecks(resolveScene(demoAfterWs())).map((r) => r.title)
    expect(new Set(titles).size).toBe(titles.length)
    expect(titles).toContain('Workstation, monitor 2: viewing distance')
  })

  it('warns when a 34″ screen is 55 cm away', () => {
    const big = { ...customMonitor('Ultrawide', 34, 80), stand: { baseD: 30, minTop: 40, maxTop: 52, weight: 3 } }
    const layout = withWs(demoAfterWs(), (ws) => ({ ...onStand(big), desk: { ...ws.desk, depth: 75 } }))
    expect(check(layout, 'viewing:ws:m')).toMatchObject({ value: 55, status: 'warn' })
  })
})

describe('screen height', () => {
  it('passes the demo stands, whose range reaches just below eye height', () => {
    expect(check(demoBeforeWs(), 'screen-height:ws:m24')?.status).toBe('pass')
  })

  it('warns when even the lowest setting puts the top above eye height', () => {
    const tall = { ...customMonitor('Tall stand', 27, 61), stand: { baseD: 20, minTop: 50, maxTop: 60, weight: 2 } }
    const r = check(withWs(demoAfterWs(), () => onStand(tall)), 'screen-height:ws:m', { ...defaultPerson(), eyeHeightOverride: 120 })
    expect(r?.status).toBe('warn')
    expect(r?.message).toBe('Top of the screen is 4 cm above eye height at its lowest setting.')
  })

  it('uses the panel’s real height, so a portrait screen on a stand sits higher', () => {
    const portrait = { monitors: [{ id: 'm', custom: customMonitor('Portrait', 27, 61), mount: 'stand' as const, orientation: 'portrait' as const }] }
    const r = check(withWs(demoAfterWs(), () => portrait), 'screen-height:ws:m')
    expect(r?.status).toBe('warn')
    expect(r?.message).toBe('Top of the screen is 9.7 cm above eye height at its lowest setting.')
  })

  it('warns and names the stand range when it cannot rise far enough', () => {
    const low = { ...customMonitor('Low stand', 24, 54), stand: { baseD: 20, minTop: 33, maxTop: 36, weight: 2 } }
    const r = check(withWs(demoAfterWs(), () => onStand(low)), 'screen-height:ws:m')
    expect(r?.status).toBe('warn')
    expect(r?.message).toContain('107–110 cm')
  })

  it('counts a sit-stand desk’s range toward reaching eye height', () => {
    const low = { ...customMonitor('Low stand', 24, 54), stand: { baseD: 20, minTop: 33, maxTop: 36, weight: 2 } }
    const layout = withWs(demoAfterWs(), (ws) => ({ ...onStand(low), desk: { ...ws.desk, height: { min: 65, max: 125 } } }))
    expect(check(layout, 'screen-height:ws:m')?.status).toBe('pass')
  })

  it('passes a monitor on an arm and gives the height band to set', () => {
    const r = check(demoAfterWs(), 'screen-height:ws:mL')
    expect(r?.status).toBe('pass')
    expect(r?.message).toContain('115–125 cm')
  })
})

describe('no monitors', () => {
  it('gives no ergonomics results', () => {
    expect(ergonomicsChecks(resolveScene(withWs(demoAfterWs(), () => ({ monitors: [] }))))).toEqual([])
  })
})
