import { describe, expect, it } from 'vitest'
import { leafEnd } from '../../domain/checks/doorSwing'
import { blankLayout, type Door } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { DOOR_SPEED_DEG_S, doorLeafPose, stepAngle } from './door'

function sceneDoor(patch: Partial<Door> = {}) {
  const door: Door = { kind: 'door', id: 'd', wall: 'back', offset: 50, width: 80, height: 200, hinge: 'start', swing: 'in', ...patch }
  const d = resolveScene({ ...blankLayout(), openings: [door] }).doors[0]
  if (!d) {
    throw new Error('no door')
  }
  return d
}

function leafDirection(rotationY: number): { x: number; y: number } {
  return { x: Math.cos(rotationY), y: -Math.sin(rotationY) }
}

describe('doorLeafPose', () => {
  it('lays the leaf along the wall when closed and along openDir at 90°', () => {
    const door = sceneDoor()
    const closed = leafDirection(doorLeafPose(door, 0).rotationY)
    expect(closed.x).toBeCloseTo(door.closedDir.x)
    expect(closed.y).toBeCloseTo(door.closedDir.y)
    const open = leafDirection(doorLeafPose(door, 90).rotationY)
    expect(open.x).toBeCloseTo(door.openDir.x)
    expect(open.y).toBeCloseTo(door.openDir.y)
    expect(doorLeafPose(door, 0)).toMatchObject({ hinge: [0.5, 0, 0], width: 0.8, height: 2 })
  })

  it('puts an outward leaf outside the room', () => {
    const door = sceneDoor({ swing: 'out' })
    const end = leafEnd(door, 90)
    const dir = leafDirection(doorLeafPose(door, 90).rotationY)
    expect(end.y).toBeLessThan(0)
    expect(dir.y).toBeCloseTo(-1)
  })
})

describe('stepAngle', () => {
  it('steps toward the target without overshooting', () => {
    expect(stepAngle(0, 82, 0.1, false)).toBeCloseTo(DOOR_SPEED_DEG_S * 0.1)
    expect(stepAngle(80, 82, 0.5, false)).toBe(82)
    expect(stepAngle(90, 82, 0.01, false)).toBeCloseTo(90 - DOOR_SPEED_DEG_S * 0.01)
  })

  it('jumps straight to the target under reduced motion', () => {
    expect(stepAngle(0, 82, 0.001, true)).toBe(82)
  })
})
