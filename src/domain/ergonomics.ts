import type { Person } from './model'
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

/** Horizontal distance (cm) from the eyes, `eyeBeyondDeskEdge` outside the desk front, to the screen surface. */
export function viewingDistance(ws: SceneWorkstation, monitor: SceneMonitor, person: Person): number {
  const eye = ws.desk.depth + person.eyeBeyondDeskEdge
  return Math.round((eye - (monitor.panel.y + monitor.panel.d)) * 10) / 10
}
