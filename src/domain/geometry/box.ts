import type { Rotation, Vec2 } from '../model'

export interface Box2 {
  x: number
  y: number
  w: number
  d: number
}

export interface Box3 extends Box2 {
  z: number
  h: number
}

export function overlap2(a: Box2, b: Box2): { w: number; d: number } | null {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const d = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y)
  if (w <= 0 || d <= 0) {
    return null
  }
  return { w, d }
}

export function rotatedFootprint(w: number, d: number, rotation: Rotation): { w: number; d: number } {
  if (rotation === 90 || rotation === 270) {
    return { w: d, d: w }
  }
  return { w, d }
}

export function boxCorners(b: Box2): Vec2[] {
  return [
    { x: b.x, y: b.y },
    { x: b.x + b.w, y: b.y },
    { x: b.x + b.w, y: b.y + b.d },
    { x: b.x, y: b.y + b.d },
  ]
}

export function boxEdges(b: Box2): [Vec2, Vec2][] {
  const [c0, c1, c2, c3] = boxCorners(b) as [Vec2, Vec2, Vec2, Vec2]
  return [
    [c0, c1],
    [c1, c2],
    [c2, c3],
    [c3, c0],
  ]
}

// Liang–Barsky clip: does the segment p0→p1 meet the (closed) box?
export function segmentIntersectsBox(p0: Vec2, p1: Vec2, b: Box2): boolean {
  const dx = p1.x - p0.x
  const dy = p1.y - p0.y
  let t0 = 0
  let t1 = 1
  const checks: [number, number][] = [
    [-dx, p0.x - b.x],
    [dx, b.x + b.w - p0.x],
    [-dy, p0.y - b.y],
    [dy, b.y + b.d - p0.y],
  ]
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) {
        return false
      }
      continue
    }
    const t = q / p
    if (p < 0) {
      t0 = Math.max(t0, t)
    } else {
      t1 = Math.min(t1, t)
    }
    if (t0 > t1) {
      return false
    }
  }
  return true
}

export function pointSegmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const lenSq = abx * abx + aby * aby
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq))
  return Math.hypot(p.x - (a.x + t * abx), p.y - (a.y + t * aby))
}

export function pointBoxDistance(p: Vec2, b: Box2): number {
  const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w))
  const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.d))
  return Math.hypot(dx, dy)
}

export function segmentBoxDistance(p0: Vec2, p1: Vec2, b: Box2): number {
  if (segmentIntersectsBox(p0, p1, b)) {
    return 0
  }
  const fromCorners = boxCorners(b).map((c) => pointSegmentDistance(c, p0, p1))
  return Math.min(pointBoxDistance(p0, b), pointBoxDistance(p1, b), ...fromCorners)
}
