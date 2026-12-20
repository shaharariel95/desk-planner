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

export function quadEdges(q: Quad): [Vec2, Vec2][] {
  return [
    [q[0], q[1]],
    [q[1], q[2]],
    [q[2], q[3]],
    [q[3], q[0]],
  ]
}
