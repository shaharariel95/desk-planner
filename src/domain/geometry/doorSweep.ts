import type { Vec2 } from '../model'
import { boxCorners, boxEdges, segmentIntersectsBox, type Box2 } from './box'

export interface DoorSweepInput {
  hinge: Vec2
  closedDir: Vec2
  openDir: Vec2
  length: number
  obstacles: { id: string; box: Box2 }[]
}

export interface DoorSweepResult {
  maxAngle: number
  blockerId: string | null
  contact: Vec2 | null
}

const EPS = 1e-9
const ANGLE_EPS = 1e-6

function shrink(b: Box2, by: number): Box2 {
  return { x: b.x + by, y: b.y + by, w: b.w - 2 * by, d: b.d - 2 * by }
}

function circleSegmentHits(centre: Vec2, r: number, a: Vec2, b: Vec2): Vec2[] {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const fx = a.x - centre.x
  const fy = a.y - centre.y
  const qa = dx * dx + dy * dy
  const qb = 2 * (fx * dx + fy * dy)
  const qc = fx * fx + fy * fy - r * r
  const disc = qb * qb - 4 * qa * qc
  if (qa === 0 || disc < 0) {
    return []
  }
  const root = Math.sqrt(disc)
  return [(-qb - root) / (2 * qa), (-qb + root) / (2 * qa)]
    .filter((t) => t >= -EPS && t <= 1 + EPS)
    .map((t) => ({ x: a.x + t * dx, y: a.y + t * dy }))
}

/**
 * The leaf is a segment rotating from closedDir (0°) to openDir (90°). First contact with a
 * convex box is a box corner landing on the leaf, or the leaf tip landing on a box edge.
 */
export function sweepDoor(input: DoorSweepInput): DoorSweepResult {
  const { hinge, closedDir, openDir, length, obstacles } = input
  const angleOf = (p: Vec2): number => {
    const vx = p.x - hinge.x
    const vy = p.y - hinge.y
    return (Math.atan2(vx * openDir.x + vy * openDir.y, vx * closedDir.x + vy * closedDir.y) * 180) / Math.PI
  }
  const closedTip = { x: hinge.x + closedDir.x * length, y: hinge.y + closedDir.y * length }

  let best: DoorSweepResult = { maxAngle: 90, blockerId: null, contact: null }
  const consider = (angle: number, id: string, contact: Vec2): void => {
    if (angle >= 0 && angle <= 90 + EPS && angle < best.maxAngle) {
      best = { maxAngle: angle < ANGLE_EPS ? 0 : angle, blockerId: id, contact }
    }
  }

  for (const { id, box: outline } of obstacles) {
    // Shrinking by a hair means a box that only touches the leaf or doorway is not contact.
    const box = shrink(outline, EPS)
    if (box.w > 0 && box.d > 0 && segmentIntersectsBox(hinge, closedTip, box)) {
      consider(0, id, { ...hinge })
      continue
    }
    for (const c of boxCorners(box)) {
      if (Math.hypot(c.x - hinge.x, c.y - hinge.y) <= length + EPS) {
        consider(angleOf(c), id, c)
      }
    }
    for (const [a, b] of boxEdges(box)) {
      for (const p of circleSegmentHits(hinge, length, a, b)) {
        consider(angleOf(p), id, p)
      }
    }
  }
  return best
}
