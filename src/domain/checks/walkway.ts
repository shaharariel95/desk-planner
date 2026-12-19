import { buildClearance, widestPath } from '../geometry/grid'
import type { Vec2, Wall } from '../model'
import type { Scene, SceneBox } from '../scene/types'
import { wallFrame, wallLength } from '../walls'
import { leafEnd, sweepSceneDoor } from './doorSwing'
import { doorLabel, round } from './labels'
import { ACCESS_OFFSET, BLOCKING_HEIGHT, GRID_CELL, WALKWAY_PASS, WALKWAY_WARN } from './thresholds'
import { statusAtLeast, type CheckResult } from './types'

interface Endpoint {
  id: string
  label: string
  point: Vec2
  ignoreId: string | null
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

function doorEndpoints(scene: Scene): Endpoint[] {
  return [...scene.doors, ...scene.passages].map((o) => {
    const isDoor = 'hinge' in o
    const a = isDoor ? o.hinge : o.from
    const b = isDoor ? leafEnd(o, 0) : o.to
    const { inward } = wallFrame(scene.room, o.wall)
    return {
      id: o.id,
      label: isDoor ? doorLabel(o.wall) : `Opening on the ${o.wall} wall`,
      point: { x: (a.x + b.x) / 2 + inward.x * ACCESS_OFFSET, y: (a.y + b.y) / 2 + inward.y * ACCESS_OFFSET },
      ignoreId: null,
    }
  })
}

function bedEndpoints(scene: Scene): Endpoint[] {
  const inside = (p: Vec2): boolean => p.x > 0 && p.y > 0 && p.x < scene.room.width && p.y < scene.room.depth
  return scene.boxes
    .filter((b): b is SceneBox => b.kind !== null && b.kind.startsWith('bed-'))
    .flatMap((b) => {
      const { x, y, w, d } = b.box
      const sides: Vec2[] =
        w >= d
          ? [{ x: x + w / 2, y: y - ACCESS_OFFSET }, { x: x + w / 2, y: y + d + ACCESS_OFFSET }]
          : [{ x: x - ACCESS_OFFSET, y: y + d / 2 }, { x: x + w + ACCESS_OFFSET, y: y + d / 2 }]
      return sides.filter(inside).map((point, i) => ({ id: `${b.sourceId}#${i}`, label: b.label, point, ignoreId: b.sourceId }))
    })
}

export function walkwayChecks(scene: Scene): CheckResult[] {
  const starts = doorEndpoints(scene)
  const beds = bedEndpoints(scene)
  const segments = wallSegments(scene)
  for (const door of scene.doors) {
    if (door.swing === 'in') {
      segments.push([door.hinge, leafEnd(door, sweepSceneDoor(scene, door).maxAngle)])
    }
  }
  const results: CheckResult[] = []
  starts.forEach((start, i) => {
    const targets = [...starts.slice(i + 1), ...beds]
    for (const target of targets) {
      const boxes = scene.boxes
        .filter((b) => b.role !== 'rug' && b.box.z < BLOCKING_HEIGHT && b.sourceId !== target.ignoreId)
        .map((b) => b.box)
      const grid = buildClearance(scene.room, { boxes, segments }, GRID_CELL)
      const path = widestPath(grid, start.point, target.point)
      const base = {
        id: `walkway:${start.id}:${target.id}`,
        title: `Walkway: ${start.label} to ${target.label}`,
        unit: 'cm' as const,
        threshold: `pass from ${WALKWAY_PASS} cm, warn from ${WALKWAY_WARN} cm (rule of thumb)`,
        involves: [start.id, target.ignoreId ?? target.id],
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
