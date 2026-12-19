import { describe, expect, it } from 'vitest'
import { POWER_PRESETS } from '../../data/workstation'
import type { Layout } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { powerChecks } from './power'
import { demoAfterWs } from './testLayouts'

const us = { preset: '120v-15a' as const, ratingW: POWER_PRESETS['120v-15a'] }
const eu = { preset: '230v-16a' as const, ratingW: POWER_PRESETS['230v-16a'] }

function noLaptop(): Layout {
  const l = demoAfterWs()
  return { ...l, workstations: l.workstations.map((ws) => ({ ...ws, computers: ws.computers.filter((c) => c.kind !== 'laptop') })) }
}

describe('power', () => {
  it('adds two default towers and two U2724Ds on a 120 V / 15 A circuit', () => {
    const r = powerChecks(resolveScene(noLaptop()), us)[0]
    expect(r).toMatchObject({ id: 'power', value: 747.8, unit: 'W', status: 'pass' })
    expect(r?.message).toContain('42%')
  })

  it('passes at 0 W with no devices', () => {
    expect(powerChecks(resolveScene({ ...demoAfterWs(), workstations: [] }), eu)[0]).toMatchObject({ value: 0, status: 'pass' })
  })

  it('fails when 3700 W exceeds a 230 V / 16 A circuit', () => {
    const l = noLaptop()
    const workstations = l.workstations.map((ws) => ({ ...ws, monitors: [], computers: ws.computers.map((c) => ({ ...c, watts: 1850 })) }))
    expect(powerChecks(resolveScene({ ...l, workstations }), eu)[0]).toMatchObject({ value: 3700, status: 'fail' })
  })

  it('warns at 80% of the rating', () => {
    const l = noLaptop()
    const workstations = l.workstations.map((ws) => ({ ...ws, monitors: [], computers: ws.computers.map((c) => ({ ...c, watts: 720 })) }))
    expect(powerChecks(resolveScene({ ...l, workstations }), us)[0]?.status).toBe('warn')
  })
})
