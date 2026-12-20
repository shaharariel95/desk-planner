import { describe, expect, it } from 'vitest'
import { demoAfterWs } from '../../domain/checks/testLayouts'
import { resolveScene } from '../../domain/scene/resolveScene'
import { dimensionLabels } from './labels'

describe('dimensionLabels', () => {
  it('labels the room and the desk in the chosen units', () => {
    const scene = resolveScene(demoAfterWs())
    expect(dimensionLabels(scene, 'cm').map((l) => [l.id, l.text])).toEqual([
      ['room-width', '274 cm'],
      ['room-depth', '300 cm'],
      ['room-height', '250 cm'],
      ['desk-ws', '155 cm'],
    ])
    expect(dimensionLabels(scene, 'in').map((l) => l.text)).toEqual(['108″', '118″', '98″', '61″'])
  })

  it('puts the width label above the back wall and the desk label at its front edge', () => {
    const labels = dimensionLabels(resolveScene(demoAfterWs()), 'cm')
    expect(labels.find((l) => l.id === 'room-width')?.position).toEqual([1.37, 2.5, 0])
    expect(labels.find((l) => l.id === 'desk-ws')?.position[2]).toBeCloseTo(0.8)
  })
})
