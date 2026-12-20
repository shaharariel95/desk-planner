import { leafEnd } from '../../domain/checks/doorSwing'
import type { SceneDoor } from '../../domain/scene/types'
import { metres, toThree, type Triple } from './space'

export const DOOR_SPEED_DEG_S = 120

export interface DoorLeafPose {
  hinge: Triple
  /** Turns the leaf, modelled along local +X from the hinge, to its direction at this angle. */
  rotationY: number
  width: number
  height: number
}

export function doorLeafPose(door: SceneDoor, angleDeg: number): DoorLeafPose {
  const end = leafEnd(door, angleDeg)
  const dx = (end.x - door.hinge.x) / door.width
  const dy = (end.y - door.hinge.y) / door.width
  return {
    hinge: toThree({ x: door.hinge.x, y: door.hinge.y, z: 0 }),
    rotationY: Math.atan2(-dy, dx),
    width: metres(door.width),
    height: metres(door.height),
  }
}

export function stepAngle(current: number, target: number, dtS: number, reduced: boolean): number {
  const step = DOOR_SPEED_DEG_S * dtS
  if (reduced || Math.abs(target - current) <= step) {
    return target
  }
  return current + Math.sign(target - current) * step
}
