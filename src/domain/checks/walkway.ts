import { buildClearance, widestPath } from '../geometry/grid'
import { quadCentre, quadOutsideAmount, type Quad } from '../geometry/shape'
import type { Vec2, Wall } from '../model'
import { workstationToRoomShape } from '../scene/frame'
import type { Scene, SceneBox } from '../scene/types'
import { wallFrame, wallLength } from '../walls'
import { leafEnd, sweepSceneDoor } from './doorSwing'
import { doorLabel, round } from './labels'
import { ACCESS_OFFSET, BLOCKING_HEIGHT, GRID_CELL, WALKWAY_PASS, WALKWAY_WARN } from './thresholds'
import { statusAtLeast, type CheckResult } from './types'

interface Endpoint<G extends Vec2 | Quad = Vec2 | Quad> {
  id: string
  label: string
  goal: G
  sourceId: string
}

const WALLS: Wall[] = ['back', 'right', 'front', 'left']

function along(scene: Scene, wall: Wall, p: Vec2): number {
  const { start, dir } = wallFrame(scene.room, wall)
  return (p.x - start.x) * dir.x + (p.y - start.y) * dir.y
}

/** Wall segments with the doorways and open passages cut out. */
function wallSegments(scene: Scene): [Vec2, Vec2][] {
  const segments: [Vec2, Vec2][] = []
  for (const wall of WALLS) {
    const { start, dir } = wallFrame(scene.room, wall)
    const gaps = [
      ...scene.doors.filter((d) => d.wall === wall).map((d) => [along(scene, wall, d.hinge), along(scene, wall, leafEnd(d, 0))]),
      ...scene.passages.filter((p) => p.wall === wall).map((p) => [along(scene, wall, p.from), along(scene, wall, p.to)]),
    ]
      .map(([a = 0, b = 0]) => [Math.min(a, b), Math.max(a, b)] as const)
      .sort((g, h) => g[0] - h[0])
    let cursor = 0
    const at = (t: number): Vec2 => ({ x: start.x + dir.x * t, y: start.y + dir.y * t })
    for (const [g0, g1] of gaps) {
      if (g0 > cursor) {
        segments.push([at(cursor), at(g0)])
      }
      cursor = Math.max(cursor, g1)
    }
    const length = wallLength(scene.room, wall)
    if (cursor < length) {
      segments.push([at(cursor), at(length)])
    }
  }
  return segments
}

function doorEndpoints(scene: Scene): Endpoint<Vec2>[] {
  return [...scene.doors, ...scene.passages].map((o) => {
    const isDoor = 'hinge' in o
    const a = isDoor ? o.hinge : o.from
    const b = isDoor ? leafEnd(o, 0) : o.to
    const { inward } = wallFrame(scene.room, o.wall)
    return {
      id: o.id,
      label: isDoor ? doorLabel(o.wall) : `Opening on the ${o.wall} wall`,
      goal: { x: (a.x + b.x) / 2 + inward.x * ACCESS_OFFSET, y: (a.y + b.y) / 2 + inward.y * ACCESS_OFFSET },
      sourceId: o.id,
    }
  })
}

/** A strip `depth` wide along the outside of the edge p→q, away from `centre`. */
function stripOutside(p: Vec2, q: Vec2, centre: Vec2, depth: number): Quad {
  const len = Math.hypot(q.x - p.x, q.y - p.y)
  let n = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len }
  if ((centre.x - p.x) * n.x + (centre.y - p.y) * n.y > 0) {
    n = { x: -n.x, y: -n.y }
  }
  return [p, q, { x: q.x + n.x * depth, y: q.y + n.y * depth }, { x: p.x + n.x * depth, y: p.y + n.y * depth }]
}

/** The strip of floor beside each long side of a bed, where you stand to get in. */
function bedEndpoints(scene: Scene): Endpoint[] {
  return scene.boxes
    .filter((b): b is SceneBox => b.kind !== null && b.kind.startsWith('bed-'))
    .flatMap((b) => {
      const [bl, br, fr, fl] = b.shape
      const centre = quadCentre(b.shape)
      const wide = Math.hypot(br.x - bl.x, br.y - bl.y) >= Math.hypot(fl.x - bl.x, fl.y - bl.y)
      const sides: [Vec2, Vec2][] = wide ? [[bl, br], [fl, fr]] : [[bl, fl], [br, fr]]
      const strips = sides
        .map(([p, q]) => stripOutside(p, q, centre, ACCESS_OFFSET))
        .sort((s, t) => quadCentre(s).y - quadCentre(t).y || quadCentre(s).x - quadCentre(t).x)
      return strips
        .filter((s) => quadOutsideAmount(s, scene.room) === 0)
        .map((goal, i) => ({ id: `${b.sourceId}#${i}`, label: b.label, goal, sourceId: b.sourceId }))
    })
}

/** The strip of floor behind each workstation chair, where you stand before sitting down. */
function chairEndpoints(scene: Scene): Endpoint[] {
  return scene.workstations.flatMap((ws) => {
    if (!ws.chair) {
      return []
    }
    const goal = workstationToRoomShape(ws, { x: ws.chair.x, y: ws.chair.y + ws.chair.d, w: ws.chair.w, d: ACCESS_OFFSET })
    return quadOutsideAmount(goal, scene.room) === 0 ? [{ id: `${ws.id}#chair`, label: `Chair at ${ws.label}`, goal, sourceId: ws.id }] : []
  })
}

export function walkwayChecks(scene: Scene): CheckResult[] {
  const starts = doorEndpoints(scene)
  const beds = [...bedEndpoints(scene), ...chairEndpoints(scene)]
  const segments = wallSegments(scene)
  for (const door of scene.doors) {
    if (door.swing === 'in') {
      segments.push([door.hinge, leafEnd(door, sweepSceneDoor(scene, door).maxAngle)])
    }
  }
  const results: CheckResult[] = []
  if (starts.length === 0 || starts.length + beds.length < 2) {
    return results
  }
  const shapes = scene.boxes.filter((b) => b.role !== 'rug' && b.role !== 'chair' && b.box.z < BLOCKING_HEIGHT).map((b) => b.shape)
  const grid = buildClearance(scene.room, { shapes, segments }, GRID_CELL)
  starts.forEach((start, i) => {
    const targets = [...starts.slice(i + 1), ...beds]
    for (const target of targets) {
      const path = widestPath(grid, start.goal, target.goal)
      const base = {
        id: `walkway:${start.id}:${target.id}`,
        title: `Walkway: ${start.label} to ${target.label}`,
        unit: 'cm' as const,
        threshold: `pass from ${WALKWAY_PASS} cm, warn from ${WALKWAY_WARN} cm (rule of thumb)`,
        involves: [start.sourceId, target.sourceId],
      }
      if (!path) {
        results.push({ ...base, status: 'fail', value: 0, message: `No path from the ${start.label.toLowerCase()} to the ${target.label.toLowerCase()}.` })
        continue
      }
      const width = round(path.width)
      results.push({
        ...base,
        status: statusAtLeast(width, WALKWAY_PASS, WALKWAY_WARN),
        value: width,
        message: `Narrowest point from the ${start.label.toLowerCase()} to the ${target.label}: ${width} cm, at ${round(path.bottleneck.x)}, ${round(path.bottleneck.y)} cm.`,
      })
    }
  })
  return results
}
