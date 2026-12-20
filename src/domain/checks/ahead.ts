import type { Box2 } from '../geometry/box'
import type { RightAngle, Rotation } from '../model'
import type { Scene } from '../scene/types'

const EPS = 1e-6

/** The front edge (zero depth) of a box whose front faces +y at rotation 0, turning clockwise seen from above. */
export function frontEdge(b: Box2, rotation: Rotation): Box2 {
  switch (rotation as RightAngle) {
    case 0:
      return { x: b.x, y: b.y + b.d, w: b.w, d: 0 }
    case 90:
      return { x: b.x, y: b.y, w: 0, d: b.d }
    case 180:
      return { x: b.x, y: b.y, w: b.w, d: 0 }
    case 270:
      return { x: b.x + b.w, y: b.y, w: 0, d: b.d }
  }
}

/** Distance from a front edge, in the direction it faces, to the near face of `b`; null if `b` is beside or behind it. */
export function aheadDistance(rotation: Rotation, front: Box2, b: Box2): number | null {
  const across = rotation === 0 || rotation === 180
  const lo = across ? front.x : front.y
  const hi = across ? front.x + front.w : front.y + front.d
  const blo = across ? b.x : b.y
  const bhi = across ? b.x + b.w : b.y + b.d
  if (Math.min(hi, bhi) - Math.max(lo, blo) <= EPS) {
    return null
  }
  const gap = {
    0: b.y - front.y,
    90: front.x - (b.x + b.w),
    180: front.y - (b.y + b.d),
    270: b.x - front.x,
  }[rotation as RightAngle]
  return gap >= -EPS ? Math.max(0, gap) : null
}

/** Distance from a front edge to the wall it faces. */
export function wallDistance(scene: Scene, rotation: Rotation, front: Box2): number {
  return { 0: scene.room.depth - front.y, 90: front.x, 180: front.y, 270: scene.room.width - front.x }[rotation as RightAngle]
}
