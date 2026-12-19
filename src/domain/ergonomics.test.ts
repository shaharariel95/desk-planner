import { describe, expect, it } from 'vitest'
import { defaultPerson } from '../data/workstation'
import { demoAfterWs } from './checks/testLayouts'
import { seatedEyeHeight, viewingDistance } from './ergonomics'
import { resolveScene } from './scene/resolveScene'

describe('seatedEyeHeight', () => {
  it('puts the default person’s eyes at seat height plus the cited share of stature', () => {
    expect(seatedEyeHeight(defaultPerson())).toBeCloseTo(125.3, 1)
  })

  it('uses the override when one is set', () => {
    expect(seatedEyeHeight({ ...defaultPerson(), eyeHeightOverride: 118 })).toBe(118)
  })
})

describe('viewingDistance', () => {
  it('is 75 cm in the demo after: desk 80, arm setback 15, eyes 10 beyond the edge', () => {
    const scene = resolveScene(demoAfterWs())
    const ws = scene.workstations[0]
    const m = ws?.monitors[0]
    if (!ws || !m) {
      throw new Error('no monitor')
    }
    expect(viewingDistance(ws, m, defaultPerson())).toBe(75)
  })
})
