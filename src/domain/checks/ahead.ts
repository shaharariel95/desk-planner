import { cosDeg, sinDeg } from '../geometry/angle'
import type { Box2 } from '../geometry/box'
import { clipHalfPlane, turnedRect, type Quad } from '../geometry/shape'
import type { Rotation, Vec2 } from '../model'
import type { Scene } from '../scene/types'
import { roomBounds } from '../walls'

const EPS = 1e-6

/** From the front-left corner to the front-right corner. */
export function frontEdgeOf(q: Quad): [Vec2, Vec2] {
  return [q[3], q[2]]
}

/** The way a front faces: +y at 0°, turning clockwise seen from above. */
export function facingOf(angle: Rotation): Vec2 {
  return { x: -sinDeg(angle), y: cosDeg(angle) }
}

/** A straight box turned to face `angle`, a right angle; its corners in front-facing order. */
export function facingShape(box: Box2, angle: Rotation): Quad {
  const across = angle % 180 === 0
  return turnedRect(box, across ? box.w : box.d, across ? box.d : box.w, angle)
}

/** Distance from a front edge, in the direction it faces, to the near side of `other`; null if beside or behind it. */
export function aheadDistance(front: [Vec2, Vec2], facing: Vec2, other: Quad): number | null {
  const [a, b] = front
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const e = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
  const strip = clipHalfPlane(clipHalfPlane(other, a, e), b, { x: -e.x, y: -e.y })
  if (strip.length < 3) {
    return null
  }
  const us = strip.map((p) => (p.x - a.x) * e.x + (p.y - a.y) * e.y)
  if (Math.max(...us) - Math.min(...us) <= EPS) {
    return null
  }
  const gap = Math.min(...strip.map((p) => (p.x - a.x) * facing.x + (p.y - a.y) * facing.y))
  return gap >= -EPS ? Math.max(0, gap) : null
}

function rayToWall(scene: Scene, p: Vec2, facing: Vec2): number {
  const { x, y, w, d } = roomBounds(scene.room)
  const ts: number[] = []
  if (facing.x > EPS) {
    ts.push((x + w - p.x) / facing.x)
  } else if (facing.x < -EPS) {
    ts.push((p.x - x) / -facing.x)
  }
  if (facing.y > EPS) {
    ts.push((y + d - p.y) / facing.y)
  } else if (facing.y < -EPS) {
    ts.push((p.y - y) / -facing.y)
  }
  return Math.min(...ts)
}

/** Distance from a front edge to the wall it faces. */
export function wallDistance(scene: Scene, front: [Vec2, Vec2], facing: Vec2): number {
  return Math.min(rayToWall(scene, front[0], facing), rayToWall(scene, front[1], facing))
}
