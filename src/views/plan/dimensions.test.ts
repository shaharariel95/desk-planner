import { describe, expect, it } from 'vitest'
import { resolveScene } from '../../domain/scene/resolveScene'
import { demoAfterWs, demoBefore } from '../../domain/checks/testLayouts'
import { dimensionLines } from './dimensions'

describe('dimensionLines', () => {
  it('always dimensions the room', () => {
    const lines = dimensionLines(resolveScene(demoBefore()), null)
    expect(lines.map((l) => l.label)).toEqual([274, 300])
  })

  it('adds size and wall distances for the selected item, skipping zero gaps', () => {
    const lines = dimensionLines(resolveScene(demoBefore()), 'drawer')
    expect(lines.map((l) => l.label).sort((a, b) => a - b)).toEqual([38, 40, 97, 137, 262, 274, 300])
  })

  it('dimensions a selected workstation by its desk footprint', () => {
    const lines = dimensionLines(resolveScene(demoAfterWs()), 'ws')
    expect(lines.map((l) => l.label).sort((a, b) => a - b)).toEqual([75, 80, 119, 155, 220, 274, 300])
    const legroom = lines.find((x) => x.label === 75)
    expect([legroom?.from.x, legroom?.to.x].sort()).toEqual([135, 210])
    const l = demoAfterWs()
    const ws = l.workstations[0]
    if (!ws) {
      throw new Error('no workstation')
    }
    const lDesk = { ...ws, desk: { ...ws.desk, shape: 'L' as const, wing: { side: 'right' as const, length: 120, depth: 50 } } }
    const lLines = dimensionLines(resolveScene({ ...l, workstations: [lDesk] }), 'ws')
    expect(lLines.map((x) => x.label)).toContain(120)
  })

  it('draws the left-wall distance from the wall to the item edge', () => {
    const gap = dimensionLines(resolveScene(demoBefore()), 'drawer').find((l) => l.label === 97)
    expect(gap?.from.x).toBe(0)
    expect(gap?.to.x).toBe(97)
  })
})
