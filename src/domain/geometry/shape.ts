import type { Rotation, Vec2 } from '../model'
import { cosDeg, sinDeg } from './angle'
import type { Box2 } from './box'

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

export function quadOutsideAmount(q: Quad, room: { width: number; depth: number }): number {
  const out = Math.max(...q.map((p) => Math.max(-p.x, -p.y, p.x - room.width, p.y - room.depth)), 0)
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

export function quadEdges(q: Quad): [Vec2, Vec2][] {
  return [
    [q[0], q[1]],
    [q[1], q[2]],
    [q[2], q[3]],
    [q[3], q[0]],
  ]
}
