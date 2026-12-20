import { normaliseAngle } from '../../domain/geometry/angle'
import type { Rotation, Vec2 } from '../../domain/model'

const SNAP_DEG = 15

/** The turn that points an item's back at `pointer`: 0 straight up, growing clockwise. */
export function knobAngle(centre: Vec2, pointer: Vec2, free: boolean): Rotation {
  const deg = (Math.atan2(pointer.x - centre.x, centre.y - pointer.y) * 180) / Math.PI
  const step = free ? 1 : SNAP_DEG
  return normaliseAngle(Math.round(deg / step) * step)
}
