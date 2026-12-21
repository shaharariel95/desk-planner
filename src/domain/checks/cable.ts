import { pointInQuad, type Quad } from '../geometry/shape'
import type { Vec2, Wall } from '../model'
import type { Scene } from '../scene/types'
import { wallRefOf } from '../walls'
import { LEAD_CM } from './thresholds'
import type { CheckResult } from './types'

export interface CableRun {
  workstationId: string
  socketId: string
  wall: Wall
  from: Vec2
  to: Vec2
  /** Down from the socket to the floor, then straight across to the desk. */
  length: number
}

function closestOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const ab = { x: b.x - a.x, y: b.y - a.y }
  const lenSq = ab.x * ab.x + ab.y * ab.y
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / lenSq))
  return { x: a.x + ab.x * t, y: a.y + ab.y * t }
}

function closestOnQuad(p: Vec2, q: Quad): Vec2 {
  if (pointInQuad(p, q)) {
    return p
  }
  const points = q.map((a, i) => closestOnSegment(p, a, q[(i + 1) % 4]!))
  return points.reduce((best, c) => (Math.hypot(c.x - p.x, c.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? c : best))
}

/** For each workstation, the shortest run to a socket, if the room has one. */
export function cableRuns(scene: Scene): CableRun[] {
  const sockets = scene.boxes.filter((b) => b.feature?.kind === 'socket')
  return scene.workstations.flatMap((ws) => {
    const runs = sockets.map((s): CableRun => {
      const from = { x: s.box.x + s.box.w / 2, y: s.box.y + s.box.d / 2 }
      const to = closestOnQuad(from, ws.shape)
      const length = Math.round(s.box.z + Math.hypot(to.x - from.x, to.y - from.y))
      return { workstationId: ws.id, socketId: s.sourceId, wall: s.feature!.wall, from, to, length }
    })
    const best = runs.reduce<CableRun | null>((a, r) => (a === null || r.length < a.length ? r : a), null)
    return best ? [best] : []
  })
}

export function cableChecks(scene: Scene): CheckResult[] {
  return cableRuns(scene).map((run) => {
    const ws = scene.workstations.find((w) => w.id === run.workstationId)!
    const reaches = run.length <= LEAD_CM
    const lead = `${LEAD_CM / 100} m`
    const verdict = reaches ? `so a standard ${lead} lead reaches.` : `longer than a standard ${lead} lead. Use a longer lead, or add a socket nearer the desk.`
    return {
      id: `cable:${ws.id}`,
      title: `${ws.label}: cable to a socket`,
      status: reaches ? 'pass' : 'warn',
      value: run.length,
      unit: 'cm',
      threshold: `up to ${LEAD_CM} cm, a standard lead (rule of thumb)`,
      message: `The nearest socket is on ${wallRefOf(scene.room, run.wall)}. A lead from it down to the floor and across to the desk runs about ${run.length} cm, ${verdict}`,
      involves: [ws.id, run.socketId],
    }
  })
}
