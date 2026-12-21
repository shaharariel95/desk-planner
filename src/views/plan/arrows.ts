import type { Vec2 } from '../../domain/model'

const ARROWS: Record<string, Vec2> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** Below this, an arrow points too far across the axis to move along it. */
const MIN_LEAN = 0.3

/** Which way an arrow key steps along `axis` (a unit vector): 1, −1, or 0 when it points across it. */
export function arrowAlong(key: string, axis: Vec2): -1 | 0 | 1 {
  const arrow = ARROWS[key]
  if (!arrow) {
    return 0
  }
  const lean = arrow.x * axis.x + arrow.y * axis.y
  if (Math.abs(lean) < MIN_LEAN) {
    return 0
  }
  return lean > 0 ? 1 : -1
}
