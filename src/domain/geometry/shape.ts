import type { Room, Rotation, Vec2 } from '../model'
import { roomBounds } from '../walls'
import { cosDeg, sinDeg } from './angle'
import { pointSegmentDistance, type Box2 } from './box'

/** A turned rectangle's corners: back-left, back-right, front-right, front-left (at 0° the front faces +y). */
export type Quad = readonly [Vec2, Vec2, Vec2, Vec2]

export function turnedBounds(w: number, d: number, angle: Rotation): { w: number; d: number } {
  const c = Math.abs(cosDeg(angle))
  const s = Math.abs(sinDeg(angle))
  return { w: w * c + d * s, d: w * s + d * c }
}

export function turnPoint(p: Vec2, angle: Rotation): Vec2 {
  const c = cosDeg(angle)
  const s = sinDeg(angle)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

export function turnedRect(bounds: Box2, w: number, d: number, angle: Rotation): Quad {
  const cx = bounds.x + bounds.w / 2
  const cy = bounds.y + bounds.d / 2
  const at = (lx: number, ly: number): Vec2 => {
    const p = turnPoint({ x: lx, y: ly }, angle)
    return { x: cx + p.x, y: cy + p.y }
  }
  return [at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)]
}

export function quadOfBox(b: Box2): Quad {
  return [
    { x: b.x, y: b.y },
    { x: b.x + b.w, y: b.y },
    { x: b.x + b.w, y: b.y + b.d },
    { x: b.x, y: b.y + b.d },
  ]
}

export function quadBounds(q: Quad): Box2 {
  const xs = q.map((p) => p.x)
  const ys = q.map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  // `+ 0` turns -0 into 0 so boxes compare cleanly
  return { x: x + 0, y: y + 0, w: Math.max(...xs) - x, d: Math.max(...ys) - y }
}

export function quadCentre(q: Quad): Vec2 {
  return { x: (q[0].x + q[2].x) / 2, y: (q[0].y + q[2].y) / 2 }
}

const EPS = 1e-6

function axesOf(q: Quad): Vec2[] {
  return [quadEdges(q)[0]!, quadEdges(q)[1]!].map(([a, b]) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    return { x: -(b.y - a.y) / len, y: (b.x - a.x) / len }
  })
}

function project(ps: readonly Vec2[], axis: Vec2): [number, number] {
  const ts = ps.map((p) => p.x * axis.x + p.y * axis.y)
  return [Math.min(...ts), Math.max(...ts)]
}

/** The smallest push that separates two turned rectangles, or null when they don't overlap. */
export function quadOverlapDepth(a: Quad, b: Quad): number | null {
  let depth = Infinity
  for (const axis of [...axesOf(a), ...axesOf(b)]) {
    const [aMin, aMax] = project(a, axis)
    const [bMin, bMax] = project(b, axis)
    depth = Math.min(depth, Math.min(aMax, bMax) - Math.max(aMin, bMin))
    if (depth <= EPS) {
      return null
    }
  }
  return depth
}

export function quadOutsideAmount(q: Quad, room: Room): number {
  const { x, y, w, d } = roomBounds(room)
  const out = Math.max(...q.map((p) => Math.max(x - p.x, y - p.y, p.x - x - w, p.y - y - d)), 0)
  return out <= EPS ? 0 : out
}

/** Keeps the part of a convex polygon where (p − on) · normal ≥ 0 (Sutherland–Hodgman, one edge). */
export function clipHalfPlane(poly: readonly Vec2[], on: Vec2, normal: Vec2): Vec2[] {
  const side = (p: Vec2): number => (p.x - on.x) * normal.x + (p.y - on.y) * normal.y
  const out: Vec2[] = []
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!
    const sp = side(p)
    const sq = side(q)
    if (sp >= 0) {
      out.push(p)
    }
    if ((sp >= 0) !== (sq >= 0)) {
      const t = sp / (sp - sq)
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
    }
  })
  return out
}

function clipToQuad(poly: readonly Vec2[], clip: Quad): Vec2[] {
  const centre = quadCentre(clip)
  return quadEdges(clip).reduce<Vec2[]>((acc, [a, b]) => {
    const n = { x: -(b.y - a.y), y: b.x - a.x }
    const inward = (centre.x - a.x) * n.x + (centre.y - a.y) * n.y >= 0 ? n : { x: -n.x, y: -n.y }
    return clipHalfPlane(acc, a, inward)
  }, [...poly])
}

/** The larger of an overlap's run along the wall direction `along` and its reach across it. */
export function quadOpeningOverlap(item: Quad, opening: Quad, along: Vec2): number | null {
  const region = clipToQuad(item, opening)
  if (region.length < 3) {
    return null
  }
  const [aMin, aMax] = project(region, along)
  const [cMin, cMax] = project(region, { x: -along.y, y: along.x })
  const run = aMax - aMin
  const reach = cMax - cMin
  if (run <= EPS || reach <= EPS) {
    return null
  }
  return Math.max(run, reach)
}

function cross(o: Vec2, a: Vec2, b: Vec2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

export function pointInQuad(p: Vec2, q: Quad): boolean {
  let positive = false
  let negative = false
  for (let i = 0; i < 4; i++) {
    const s = cross(q[i]!, q[(i + 1) % 4]!, p)
    positive = positive || s > 0
    negative = negative || s < 0
  }
  return !(positive && negative)
}

export function pointQuadDistance(p: Vec2, q: Quad): number {
  if (pointInQuad(p, q)) {
    return 0
  }
  return Math.min(...quadEdges(q).map(([a, b]) => pointSegmentDistance(p, a, b)))
}

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

export function segmentQuadDistance(a: Vec2, b: Vec2, q: Quad): number {
  if (pointInQuad(a, q) || pointInQuad(b, q) || quadEdges(q).some(([c, d]) => segmentsCross(a, b, c, d))) {
    return 0
  }
  return Math.min(pointQuadDistance(a, q), pointQuadDistance(b, q), ...q.map((c) => pointSegmentDistance(c, a, b)))
}

/** Moves every edge of a turned rectangle inward by `by` (outward when negative). */
export function insetQuad(q: Quad, by: number): Quad {
  const unit = (from: Vec2, to: Vec2): Vec2 => {
    const len = Math.hypot(to.x - from.x, to.y - from.y)
    return { x: (to.x - from.x) / len, y: (to.y - from.y) / len }
  }
  const moved = q.map((p, i) => {
    const next = unit(p, q[(i + 1) % 4]!)
    const prev = unit(p, q[(i + 3) % 4]!)
    return { x: p.x + (next.x + prev.x) * by, y: p.y + (next.y + prev.y) * by }
  })
  return moved as unknown as Quad
}

/** The true width (back edge) and depth (left edge) of a turned rectangle. */
export function quadSize(q: Quad): { w: number; d: number } {
  const [bl, br, , fl] = q
  return { w: Math.hypot(br.x - bl.x, br.y - bl.y), d: Math.hypot(fl.x - bl.x, fl.y - bl.y) }
}

export function quadEdges(q: Quad): [Vec2, Vec2][] {
  return [
    [q[0], q[1]],
    [q[1], q[2]],
    [q[2], q[3]],
    [q[3], q[0]],
  ]
}
