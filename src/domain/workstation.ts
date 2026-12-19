import type { Workstation } from './model'

/** Local bounding size: x along the desk, y from the back edge toward the user. An L wing runs toward the user. */
export function workstationSize(ws: Workstation): { w: number; d: number } {
  const { desk } = ws
  if (desk.shape === 'L' && desk.wing) {
    return { w: desk.width, d: Math.max(desk.depth, desk.wing.length) }
  }
  return { w: desk.width, d: desk.depth }
}

export function deskHeightRange(ws: Workstation): { min: number; max: number } {
  const h = ws.desk.height
  return typeof h === 'number' ? { min: h, max: h } : { min: Math.min(h.min, h.max), max: Math.max(h.min, h.max) }
}
