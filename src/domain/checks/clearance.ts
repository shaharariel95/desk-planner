import type { Vec2 } from '../model'
import type { Scene, SceneBox } from '../scene/types'
import { wallBearing, wallRefOf } from '../walls'
import { aheadDistance, facingOf, facingShape, frontEdgeOf, wallDistance } from './ahead'
import { round } from './labels'
import { BLOCKING_HEIGHT, FRONT_CLEARANCE, RADIATOR_CLEARANCE, WINDOW_ZONE } from './thresholds'
import type { CheckResult } from './types'

function isObstacle(b: SceneBox): boolean {
  return b.role !== 'rug' && b.role !== 'wall-item' && b.role !== 'wall-feature' && b.role !== 'chair'
}

function labelOf(scene: Scene, b: SceneBox): string {
  const ws = scene.workstations.find((w) => w.id === b.workstationId)
  return ws ? ws.label : b.label
}

/** The nearest obstacle in front of `front`, per source, sorted by distance. */
function ahead(scene: Scene, front: [Vec2, Vec2], facing: Vec2, skip: string): { box: SceneBox; distance: number }[] {
  const nearest = new Map<string, { box: SceneBox; distance: number }>()
  for (const b of scene.boxes) {
    if (b.sourceId === skip || !isObstacle(b)) {
      continue
    }
    const distance = aheadDistance(front, facing, b.shape)
    const prev = nearest.get(b.sourceId)
    if (distance !== null && (!prev || distance < prev.distance)) {
      nearest.set(b.sourceId, { box: b, distance })
    }
  }
  return [...nearest.values()].sort((a, b) => a.distance - b.distance)
}

function frontClearanceChecks(scene: Scene): CheckResult[] {
  return scene.boxes.flatMap((b) => {
    if (b.role !== 'furniture' || (b.kind !== 'wardrobe' && b.kind !== 'drawer-unit')) {
      return []
    }
    const needed = FRONT_CLEARANCE[b.kind]
    const front = frontEdgeOf(b.shape)
    const facing = facingOf(b.angle)
    const near = ahead(scene, front, facing, b.sourceId).filter((o) => o.box.box.z < BLOCKING_HEIGHT)[0]
    const toWall = wallDistance(scene, front, facing)
    const free = round(Math.min(toWall, near?.distance ?? Infinity), 1)
    const blocker = near && near.distance < toWall ? near.box : null
    return [
      {
        id: `front-clearance:${b.sourceId}`,
        title: `Room in front of ${b.label}`,
        status: free >= needed ? 'pass' : 'warn',
        value: free,
        unit: 'cm',
        threshold: `${needed} cm or more`,
        message: free >= needed ? `${free} cm in front of ${b.label}.` : `${free} cm in front of ${b.label}, needs ${needed}.`,
        involves: blocker ? [b.sourceId, blocker.sourceId] : [b.sourceId],
      },
    ]
  })
}

function radiatorChecks(scene: Scene): CheckResult[] {
  return scene.boxes.flatMap((b) => {
    if (b.feature?.kind !== 'radiator') {
      return []
    }
    const rotation = wallBearing(scene.room, b.feature.wall)
    const near = ahead(scene, frontEdgeOf(facingShape(b.box, rotation)), facingOf(rotation), b.sourceId)[0]
    const tooClose = near !== undefined && near.distance < RADIATOR_CLEARANCE
    return [
      {
        id: `radiator:${b.sourceId}`,
        title: `${b.label === 'radiator' ? 'Radiator' : b.label} kept clear`,
        status: tooClose ? 'warn' : 'pass',
        value: near ? round(near.distance, 1) : null,
        unit: 'cm',
        threshold: `${RADIATOR_CLEARANCE} cm or more`,
        message: tooClose
          ? `${labelOf(scene, near.box)} is ${round(near.distance, 1)} cm from the radiator; keep ${RADIATOR_CLEARANCE} cm for air to flow.`
          : 'Nothing stands within reach of the radiator.',
        involves: tooClose ? [b.sourceId, near.box.sourceId] : [b.sourceId],
      },
    ]
  })
}

function windowChecks(scene: Scene): CheckResult[] {
  return scene.windows.flatMap((w) => {
    const tall = new Map<string, SceneBox>()
    for (const { box, distance } of ahead(scene, [w.from, w.to], facingOf(wallBearing(scene.room, w.wall)), w.id)) {
      if (distance <= WINDOW_ZONE && box.box.z + box.box.h > w.sill && !tall.has(box.sourceId)) {
        tall.set(box.sourceId, box)
      }
    }
    return [...tall.values()].map((b) => ({
      id: `window-blocked:${w.id}:${b.sourceId}`,
      title: `${labelOf(scene, b)} in front of the window`,
      status: 'warn' as const,
      value: round(b.box.z + b.box.h, 1),
      unit: 'cm' as const,
      threshold: `no taller than the ${round(w.sill)} cm sill within ${WINDOW_ZONE} cm`,
      message: `${labelOf(scene, b)} is ${round(b.box.z + b.box.h)} cm tall, above the ${round(w.sill)} cm sill of the window on ${wallRefOf(scene.room, w.wall)}.`,
      involves: [b.sourceId],
    }))
  })
}

export function clearanceChecks(scene: Scene): CheckResult[] {
  return [...frontClearanceChecks(scene), ...radiatorChecks(scene), ...windowChecks(scene)]
}
