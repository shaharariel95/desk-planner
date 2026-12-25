import { eyesFromScreen } from './ergonomics'
import { MAX_MONITOR_ANGLE, type Person, type Workstation } from './model'
import { layoutWorkstation } from './scene/workstationLayout'

/** The whole angle at which this monitor looks straight at the eyes, or null when it is already in front of the person. */
export function angleFacingYou(ws: Workstation, monitorId: string, person: Person): number | null {
  let best: { angle: number; off: number } | null = null
  // Turning a monitor also moves the seat and the row, so each angle is laid out and measured.
  for (let angle = 1; angle <= MAX_MONITOR_ANGLE; angle++) {
    const scene = layoutWorkstation({ ...ws, monitors: ws.monitors.map((m) => (m.id === monitorId ? { ...m, angle } : m)) })
    const monitor = scene.monitors.find((m) => m.id === monitorId)
    if (!monitor || monitor.turn === 0) {
      return null
    }
    const { ahead, side } = eyesFromScreen(scene, monitor, person)
    const off = Math.abs(Math.atan2(side, ahead))
    if (best === null || off < best.off) {
      best = { angle, off }
    }
  }
  return best?.angle ?? null
}
