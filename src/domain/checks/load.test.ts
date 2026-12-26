import { describe, expect, it } from 'vitest'
import type { DeskMaterial, Layout } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { loadChecks } from './load'
import { customMonitor, demoAfterWs, testWorkstation } from './testLayouts'

function deskWithTwoMonitors(material: DeskMaterial, mount: 'stand' | 'arm' = 'stand'): Layout {
  const base = testWorkstation()
  const ws = testWorkstation({
    placement: { x: 50, y: 0, rotation: 0 },
    desk: { ...base.desk, material, legs: { ...base.desk.legs, insetFromEnds: 2.5 } },
    monitors: ['a', 'b'].map((id) => ({ id, custom: customMonitor(id, 24, 54), mount, orientation: 'landscape' as const })),
  })
  return { ...demoAfterWs(), workstations: [ws] }
}

describe('load', () => {
  it('warns about a 129 cm chipboard span carrying 12 kg, as a rule of thumb', () => {
    const r = loadChecks(resolveScene(deskWithTwoMonitors('chipboard'))).find((c) => c.id === 'load:ws')
    expect(r).toMatchObject({ status: 'warn', value: 12 })
    expect(r?.threshold).toContain('rule of thumb, not engineering')
    expect(r?.message).toContain('129 cm')
  })

  it('says what would carry the load', () => {
    const message = loadChecks(resolveScene(deskWithTwoMonitors('chipboard')))[0]?.message
    expect(message).toBe('12 kg on a 129 cm chipboard span may make the top sag over time. A plywood or steel-frame top would carry it, or legs no more than 120 cm apart.')
  })

  it('passes the same load on a steel frame', () => {
    expect(loadChecks(resolveScene(deskWithTwoMonitors('steel-frame')))[0]?.status).toBe('pass')
  })

  it('counts an arm as 4 kg per monitor instead of the stand', () => {
    expect(loadChecks(resolveScene(deskWithTwoMonitors('chipboard', 'arm')))[0]?.value).toBe(16)
  })

  it('never fails', () => {
    const heavy = deskWithTwoMonitors('chipboard')
    const ws = heavy.workstations[0]
    if (!ws) {
      throw new Error('no workstation')
    }
    const monitors = Array.from({ length: 4 }, (_, i) => ({ id: `m${i}`, custom: { ...customMonitor('Heavy', 32, 30), weightNoStand: 15 }, mount: 'stand' as const, orientation: 'landscape' as const }))
    const r = loadChecks(resolveScene({ ...heavy, workstations: [{ ...ws, monitors }] }))[0]
    expect(r?.status).toBe('warn')
  })
})
