import { describe, expect, it } from 'vitest'
import { resolveScene } from '../../domain/scene/resolveScene'
import { demoBefore } from '../../domain/checks/testLayouts'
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

  it('draws the left-wall distance from the wall to the item edge', () => {
    const gap = dimensionLines(resolveScene(demoBefore()), 'drawer').find((l) => l.label === 97)
    expect(gap?.from.x).toBe(0)
    expect(gap?.to.x).toBe(97)
  })
})
