import { describe, expect, it } from 'vitest'
import { demoAfterWs, testWorkstation } from '../../domain/checks/testLayouts'
import { blankLayout, type Rotation } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { rectRoom } from '../../domain/walls'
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

  it('turns the chair camera in place like a head, still facing the desk', () => {
    const cam = cameraFor(withChair(0), 'chair')
    const [px = 0, py = 0, pz = 0] = cam?.position ?? []
    const [tx = 0, ty = 0, tz = 0] = cam?.target ?? []
    expect(Math.hypot(tx - px, ty - py, tz - pz)).toBeLessThan(2 * M)
    expect(tz).toBeLessThan(pz)
    expect(ty).toBeLessThan(py)
    expect(cam?.lookAround).toBe(true)
    expect(cameraFor(withChair(0), 'isometric')?.lookAround).toBe(false)
  })

  it('fits the whole room, wall tops included, in the top view', () => {
    const scene = resolveScene({ ...blankLayout(), room: rectRoom(400, 300, 250) })
    const cam = cameraFor(scene, 'top')
    const above = (cam?.position[1] ?? 0) - 250 * M
    const halfAngle = Math.atan((200 * M) / above) * (180 / Math.PI)
    expect(halfAngle).toBeLessThan((cam?.fov ?? 0) / 2)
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

  it('frames a room whose outline does not start at the origin', () => {
    const base = rectRoom(300, 200, 250)
    const room = { ...base, corners: base.corners.map((c) => ({ ...c, x: c.x + 100, y: c.y + 50 })) }
    const scene = resolveScene({ ...blankLayout(), room, openings: [] })
    for (const preset of ['isometric', 'top', 'front'] as const) {
      const cam = cameraFor(scene, preset)
      expect(cam?.target, preset).toEqual([2.5, 1.25, 1.5])
      const [x = 0, , z = 0] = cam?.position ?? []
      const outside = x < 1 || x > 4 || z < 0.5 || z > 2.5
      expect(outside || preset === 'top', preset).toBe(true)
    }
    const [tx = 0, , tz = 0] = cameraFor(scene, 'top')?.position ?? []
    expect([tx, tz]).toEqual([2.5, expect.closeTo(1.51, 2)])
  })
})
