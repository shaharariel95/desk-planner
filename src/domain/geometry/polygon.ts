import type { Room, Vec2 } from '../model'
import { MAX_CORNERS, MIN_WALL, roomBounds, roomWalls } from '../walls'
import { pointSegmentDistance } from './box'
import { pointInQuad, quadEdges, type Quad } from './shape'

const EPS = 1e-6

export function roomPolygon(room: Room): Vec2[] {
  return room.corners.map((c) => ({ x: c.x, y: c.y }))
}

function edges(ps: readonly Vec2[]): [Vec2, Vec2][] {
  return ps.map((p, i) => [p, ps[(i + 1) % ps.length]!])
}

function cross(o: Vec2, a: Vec2, b: Vec2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

/** Positive when the corners run clockwise on the plan (y pointing down). */
export function polygonArea(ps: readonly Vec2[]): number {
  return edges(ps).reduce((sum, [a, b]) => sum + a.x * b.y - b.x * a.y, 0) / 2
}

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  return cross(c, d, a) * cross(c, d, b) < 0 && cross(a, b, c) * cross(a, b, d) < 0
}

function segmentsDistance(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  if (segmentsCross(a, b, c, d)) {
    return 0
  }
  return Math.min(pointSegmentDistance(a, c, d), pointSegmentDistance(b, c, d), pointSegmentDistance(c, a, b), pointSegmentDistance(d, a, b))
}

/** 3–24 corners, clockwise, every wall at least MIN_WALL long, and no wall touching another except its neighbours. */
export function isValidRoom(room: Room): boolean {
  return roomProblem(room) === null
}

/** What makes the room's shape invalid, naming the walls, or null when it is valid. */
export function roomProblem(room: Room): string | null {
  const ps = roomPolygon(room)
  const n = ps.length
  if (n < 3 || n > MAX_CORNERS) {
    return `a room needs 3 to ${MAX_CORNERS} corners, not ${n}`
  }
  const name = (i: number): string => room.corners[i % n]!.name
  const es = edges(ps)
  for (let i = 0; i < n; i++) {
    const [a, b] = es[i]!
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length < MIN_WALL) {
      return `${name(i)} is ${Math.round(length * 10) / 10} cm long; every wall must be at least ${MIN_WALL} cm`
    }
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = es[i]!
    const [, c] = es[(i + 1) % n]!
    const folded = Math.abs(cross(a, b, c)) <= EPS && (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0
    if (folded) {
      return `${name(i + 1)} doubles back along ${name(i)}`
    }
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) {
        continue
      }
      const [p, q] = es[j]!
      if (segmentsDistance(a, b, p, q) <= EPS) {
        return `${name(i)} crosses or touches ${name(j)}`
      }
    }
  }
  if (polygonArea(ps) <= 0) {
    return 'the corners run anticlockwise; list them clockwise, seen from above with x along the back wall and y into the room'
  }
  return null
}

export function pointPolygonDistance(p: Vec2, ps: readonly Vec2[]): number {
  let nearest = Infinity
  for (let i = 0; i < ps.length; i++) {
    nearest = Math.min(nearest, pointSegmentDistance(p, ps[i]!, ps[(i + 1) % ps.length]!))
  }
  return nearest
}

/** The walls count as inside. The walkway grid asks this for every cell, so it creates no arrays. */
export function pointInPolygon(p: Vec2, ps: readonly Vec2[]): boolean {
  let inside = false
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i]!
    const b = ps[(i + 1) % ps.length]!
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) {
      inside = !inside
    }
  }
  return inside || pointPolygonDistance(p, ps) <= EPS
}

/** The shorter distance the quad must move, to one side or the other, to clear the line through a and b. */
function clearLine(q: Quad, a: Vec2, b: Vec2): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const sides = q.map((p) => cross(a, b, p) / len)
  return Math.min(Math.max(...sides), -Math.min(...sides))
}

/** How far a turned item reaches past the walls, including a room corner poking into it or a wall running through it. */
export function quadOutsideRoom(q: Quad, room: Room): number {
  const ps = roomPolygon(room)
  let out = 0
  for (const p of q) {
    if (!pointInPolygon(p, ps)) {
      out = Math.max(out, pointPolygonDistance(p, ps))
    }
  }
  for (const c of ps) {
    if (pointInQuad(c, q)) {
      out = Math.max(out, Math.min(...quadEdges(q).map(([a, b]) => pointSegmentDistance(c, a, b))))
    }
  }
  for (const [a, b] of edges(ps)) {
    const through = !pointInQuad(a, q) && !pointInQuad(b, q) && quadEdges(q).some(([c, d]) => segmentsCross(a, b, c, d))
    if (through) {
      out = Math.max(out, clearLine(q, a, b))
    }
  }
  return out <= EPS ? 0 : out
}

/** Distance along `dir` (a unit vector) from `p` to the nearest wall it walks into from inside, or Infinity. */
export function rayToWalls(room: Room, p: Vec2, dir: Vec2): number {
  return hitAhead(room, p, dir)?.distance ?? Infinity
}

/** The index of the wall that `dir` (a unit vector) from `p` walks into first, or null. */
export function wallAhead(room: Room, p: Vec2, dir: Vec2): number | null {
  return hitAhead(room, p, dir)?.index ?? null
}

function hitAhead(room: Room, p: Vec2, dir: Vec2): { distance: number; index: number } | null {
  let best: { distance: number; index: number } | null = null
  for (const [index, [a, b]] of edges(roomPolygon(room)).entries()) {
    const e = { x: b.x - a.x, y: b.y - a.y }
    const denom = dir.x * e.y - dir.y * e.x
    const towardWall = dir.y * e.x - dir.x * e.y < 0
    if (Math.abs(denom) <= EPS || !towardWall) {
      continue
    }
    const t = ((a.x - p.x) * e.y - (a.y - p.y) * e.x) / denom
    const u = ((a.x - p.x) * dir.y - (a.y - p.y) * dir.x) / denom
    const distance = Math.max(0, t)
    if (t >= -EPS && u >= -EPS && u <= 1 + EPS && (best === null || distance < best.distance)) {
      best = { distance, index }
    }
  }
  return best
}

/** Moves every edge of a clockwise polygon outward by `by`; mitres are capped at 4 × by. */
export function offsetPolygon(ps: readonly Vec2[], by: number): Vec2[] {
  const n = ps.length
  const outward = edges(ps).map(([a, b]) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    return { x: (b.y - a.y) / len, y: -(b.x - a.x) / len }
  })
  return ps.map((p, i) => {
    const before = outward[(i - 1 + n) % n]!
    const after = outward[i]!
    const sum = { x: before.x + after.x, y: before.y + after.y }
    const dot = (sum.x * after.x + sum.y * after.y) || EPS
    const scale = Math.min(by / dot, 4 * by / Math.hypot(sum.x, sum.y) || 0)
    return { x: p.x + sum.x * scale + 0, y: p.y + sum.y * scale + 0 }
  })
}

const INTERIOR_INSET = 30

/** The middle of the room's bounds when that is well inside the floor; otherwise just inside its longest wall. */
export function interiorPoint(room: Room): Vec2 {
  const ps = roomPolygon(room)
  const b = roomBounds(room)
  const centre = { x: b.x + b.w / 2, y: b.y + b.d / 2 }
  if (pointInPolygon(centre, ps) && pointPolygonDistance(centre, ps) >= INTERIOR_INSET) {
    return centre
  }
  const longest = roomWalls(room).reduce((m, w) => (w.length > m.length ? w : m))
  const inset = Math.min(INTERIOR_INSET, longest.length / 2)
  return {
    x: (longest.start.x + longest.end.x) / 2 + longest.inward.x * inset,
    y: (longest.start.y + longest.end.y) / 2 + longest.inward.y * inset,
  }
}
