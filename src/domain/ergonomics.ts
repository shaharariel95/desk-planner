import { turnPoint } from './geometry/shape'
import type { Person, Vec2 } from './model'
import type { SceneMonitor, SceneWorkstation } from './scene/types'

/**
 * Sitting eye height ÷ stature at the 50th percentile: 31.65/69.09 = 0.458 for men, 29.45/64.02 = 0.460 for women.
 * Gordon et al. (2014), 2012 Anthropometric Survey of U.S. Army Personnel (ANSUR II), via NC State Ergonomics Center.
 */
export const EYE_ABOVE_SEAT_RATIO = 0.459

/** Eye height above the floor (cm) when seated. */
export function seatedEyeHeight(person: Person): number {
  if (person.eyeHeightOverride !== null) {
    return person.eyeHeightOverride
  }
  return person.seatHeight + EYE_ABOVE_SEAT_RATIO * person.stature
}

/** The way from the middle of the screen to the eyes, seen from the screen: `ahead` of it and off to its `side` (cm). */
export function eyesFromScreen(ws: Pick<SceneWorkstation, 'seat' | 'desk'>, monitor: SceneMonitor, person: Person): { ahead: number; side: number } {
  const { panel, turn } = monitor
  const eye: Vec2 = { x: ws.seat, y: ws.desk.depth + person.eyeBeyondDeskEdge }
  const seen = turnPoint({ x: eye.x - (panel.x + panel.w / 2), y: eye.y - (panel.y + panel.d / 2) }, -turn)
  return { ahead: seen.y - panel.d / 2, side: seen.x }
}

/** Horizontal distance (cm) from the eyes, `eyeBeyondDeskEdge` outside the desk front, square on to the screen surface. */
export function viewingDistance(ws: SceneWorkstation, monitor: SceneMonitor, person: Person): number {
  return Math.round(eyesFromScreen(ws, monitor, person).ahead * 10) / 10
}
