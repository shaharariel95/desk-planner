import type { Vec2 } from '../model'
import { insetQuad, quadEdges, segmentQuadDistance, type Quad } from './shape'

export interface DoorSweepInput {
  hinge: Vec2
  closedDir: Vec2
  openDir: Vec2
  length: number
  obstacles: { id: string; shape: Quad }[]
  /** Room walls other than the door's own. */
  walls?: { id: string; a: Vec2; b: Vec2 }[]
}

export interface DoorSweepResult {
  maxAngle: number
  blockerId: string | null
  contact: Vec2 | null
}

const EPS = 1e-9
const ANGLE_EPS = 1e-6
const WALL_ANGLE_EPS = 1e-3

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
  const { hinge, closedDir, openDir, length, obstacles, walls = [] } = input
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

  for (const { id, shape: outline } of obstacles) {
    // Shrinking by a hair means a shape that only touches the leaf or doorway is not contact.
    const shape = insetQuad(outline, EPS)
    const solid = quadEdges(outline).every(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 2 * EPS)
    if (solid && segmentQuadDistance(hinge, closedTip, shape) === 0) {
      consider(0, id, { ...hinge })
      continue
    }
    for (const c of shape) {
      if (Math.hypot(c.x - hinge.x, c.y - hinge.y) <= length + EPS) {
        consider(angleOf(c), id, c)
      }
    }
    for (const [a, b] of quadEdges(shape)) {
      for (const p of circleSegmentHits(hinge, length, a, b)) {
        consider(angleOf(p), id, p)
      }
    }
  }

  // A wall that meets the doorway at a corner touches the leaf only at 0° or 90°, which is no contact.
  const considerWall = (p: Vec2, id: string): void => {
    const angle = angleOf(p)
    if (angle > WALL_ANGLE_EPS && angle < 90 - WALL_ANGLE_EPS) {
      consider(angle, id, p)
    }
  }
  for (const { id, a, b } of walls) {
    for (const end of [a, b]) {
      if (Math.hypot(end.x - hinge.x, end.y - hinge.y) <= length + EPS) {
        considerWall(end, id)
      }
    }
    for (const p of circleSegmentHits(hinge, length, a, b)) {
      considerWall(p, id)
    }
  }
  return best
}
