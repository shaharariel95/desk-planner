import { describe, expect, it } from 'vitest'
import { demoAfterWs, testWorkstation } from '../../domain/checks/testLayouts'
import { blankLayout, type Rotation } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { cameraFor } from './cameras'
import { M } from './space'

function withChair(rotation: Rotation) {
  const ws = testWorkstation({ placement: { x: 80, y: 100, rotation }, chair: { w: 50, d: 50, seatHeight: 45 } })
  return resolveScene({ ...blankLayout(), workstations: [ws] })
}

describe('cameraFor', () => {
  it('puts the chair camera at seated eye height in front of the desk', () => {
    const cam = cameraFor(resolveScene(demoAfterWs()), 'chair')
    expect(cam?.position[1]).toBeCloseTo(125.3 * M, 1)
    expect(cam?.position[2] ?? 0).toBeGreaterThan(80 * M)
    expect(cam?.target[2] ?? 0).toBeLessThan(cam?.position[2] ?? 0)
  })

  it('widens the lens from the chair so the desk shows, not just the screens', () => {
    expect(cameraFor(resolveScene(demoAfterWs()), 'chair')?.fov).toBe(75)
    expect(cameraFor(resolveScene(demoAfterWs()), 'isometric')?.fov).toBe(45)
  })

  it('mirrors the chair camera for a desk turned 180°', () => {
    const front = cameraFor(withChair(0), 'chair')
    const back = cameraFor(withChair(180), 'chair')
    expect(front?.position[2]).toBeCloseTo((100 + 70 + 10) * M)
    expect(back?.position[2]).toBeCloseTo((100 - 10) * M)
    expect(back?.target[2] ?? 0).toBeGreaterThan(back?.position[2] ?? 0)
  })

  it('has no chair camera without a chair', () => {
    expect(cameraFor(resolveScene(blankLayout()), 'chair')).toBeNull()
  })

  it('places every outside preset outside the room, looking at its centre', () => {
    const scene = resolveScene(blankLayout())
    for (const preset of ['isometric', 'top', 'front'] as const) {
      const cam = cameraFor(scene, preset)
      const [x = 0, y = 0, z = 0] = cam?.position ?? []
      const outside = x < 0 || x > 3 || z < 0 || z > 3 || y > 2.5
      expect(outside, preset).toBe(true)
      expect(cam?.target).toEqual([1.5, 1.25, 1.5])
    }
  })
})
