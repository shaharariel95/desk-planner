import { describe, expect, it } from 'vitest'
import { MONITORS, monitorById, resolveMonitorSpec } from './monitors'

const MANUFACTURER_DOMAINS = ['dell.com', 'lg.com', 'samsung.com', 'benq.com', 'asus.com', 'aoc.com']

function between(value: number, min: number, max: number): boolean {
  return value >= min && value <= max
}

describe('monitor catalogue', () => {
  it('has at least 12 entries with unique ids, including the U2724D', () => {
    expect(MONITORS.length).toBeGreaterThanOrEqual(12)
    expect(new Set(MONITORS.map((m) => m.id)).size).toBe(MONITORS.length)
    expect(monitorById('dell-u2724d')?.model).toBe('U2724D')
  })

  it.each(MONITORS.map((m) => [m.id, m] as const))('%s is sourced from its manufacturer and plausible', (_, m) => {
    const host = new URL(m.source).hostname
    expect(m.source.startsWith('https://')).toBe(true)
    expect(MANUFACTURER_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))).toBe(true)
    expect(m.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(between(m.diagonalIn, 21, 49)).toBe(true)
    expect(between(m.width, 45, 125)).toBe(true)
    expect(between(m.panelHeight, 25, 60)).toBe(true)
    expect(between(m.weightNoStand, 2, 15)).toBe(true)
    expect(between(m.typicalWatts, 5, 120)).toBe(true)
    expect(between(m.maxRefresh, 50, 360)).toBe(true)
    expect(m.inputs.length).toBeGreaterThan(0)
    if (m.stand) {
      expect(m.stand.minTop).toBeLessThanOrEqual(m.stand.maxTop)
      expect(m.stand.minTop).toBeGreaterThanOrEqual(m.panelHeight)
      expect(between(m.stand.baseD, 15, 35)).toBe(true)
      expect(between(m.stand.weight, 0.2, 5)).toBe(true)
    }
  })

  it('resolves a catalogue monitor, a custom one, and nothing for an unknown id', () => {
    expect(resolveMonitorSpec({ id: 'a', catalogueId: 'dell-u2724d', mount: 'arm', orientation: 'landscape' })?.diagonalIn).toBeCloseTo(27, 0)
    const custom = { label: 'Mine', diagonalIn: 24, width: 54, panelHeight: 32, depthNoStand: 5, weightNoStand: 3, inputs: ['hdmi-2.0' as const], resolution: [1920, 1080] as [number, number], maxRefresh: 60, typicalWatts: 20 }
    expect(resolveMonitorSpec({ id: 'b', custom, mount: 'stand', orientation: 'landscape' })?.label).toBe('Mine')
    expect(resolveMonitorSpec({ id: 'c', catalogueId: 'nope', mount: 'stand', orientation: 'landscape' })).toBeNull()
  })
})
