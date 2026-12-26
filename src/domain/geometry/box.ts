import type { Vec2 } from '../model'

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

export function pointSegmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const lenSq = abx * abx + aby * aby
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq))
  const dx = p.x - (a.x + t * abx)
  const dy = p.y - (a.y + t * aby)
  return Math.sqrt(dx * dx + dy * dy)
}

export function pointBoxDistance(p: Vec2, b: Box2): number {
  const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w))
  const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.d))
  return Math.sqrt(dx * dx + dy * dy)
}
