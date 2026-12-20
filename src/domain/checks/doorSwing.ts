import { sweepDoor, type DoorSweepResult } from '../geometry/doorSweep'
import { segmentQuadDistance, type Quad } from '../geometry/shape'
import type { Vec2 } from '../model'
import type { Scene, SceneDoor } from '../scene/types'
import { roomWalls } from '../walls'
import { doorLabel, lowerFirst, round } from './labels'
import { DOOR_ANGLE_PASS, DOOR_ANGLE_WARN, PASSAGE_PASS, PASSAGE_WARN } from './thresholds'
import { statusAtLeast, type CheckResult } from './types'

export function leafEnd(door: SceneDoor, angleDeg: number): Vec2 {
  const a = (angleDeg * Math.PI) / 180
  return {
    x: door.hinge.x + (door.closedDir.x * Math.cos(a) + door.openDir.x * Math.sin(a)) * door.width,
    y: door.hinge.y + (door.closedDir.y * Math.cos(a) + door.openDir.y * Math.sin(a)) * door.width,
  }
}

interface Obstacle {
  id: string
  label: string
  shape: Quad
}

// Other doors' closed leaves sit in their wall plane, which an in-room sweep never crosses;
// two doors swinging into each other are reported by the swing-overlap check instead.
function obstaclesFor(scene: Scene, door: SceneDoor): Obstacle[] {
  return scene.boxes
    .filter((b) => b.role !== 'rug' && b.box.z < door.height)
    .map((b) => ({ id: b.sourceId, label: b.label, shape: b.shape }))
}

const WALL_PREFIX = 'wall:'

function wallsFor(scene: Scene, door: SceneDoor): { id: string; label: string; a: Vec2; b: Vec2 }[] {
  return roomWalls(scene.room)
    .filter((w) => w.id !== door.wall)
    .map((w) => ({ id: `${WALL_PREFIX}${w.id}`, label: w.name, a: w.start, b: w.end }))
}

export function sweepSceneDoor(scene: Scene, door: SceneDoor): DoorSweepResult {
  if (door.swing === 'out') {
    return { maxAngle: 90, blockerId: null, contact: null }
  }
  return sweepDoor({ ...door, length: door.width, obstacles: obstaclesFor(scene, door), walls: wallsFor(scene, door) })
}

function swingResult(scene: Scene, door: SceneDoor, sweep: DoorSweepResult): CheckResult {
  const base = {
    id: `door-swing:${door.id}`,
    title: `${doorLabel(scene.room, door.wall)}: opening angle`,
    unit: 'deg' as const,
    threshold: `pass at ${DOOR_ANGLE_PASS}°, warn from ${DOOR_ANGLE_WARN}°`,
  }
  if (door.swing === 'out') {
    return { ...base, status: 'pass', value: 90, message: 'Opens outward, so it needs no space inside the room.', involves: [door.id] }
  }
  const angle = round(sweep.maxAngle, 1)
  const status = statusAtLeast(angle, DOOR_ANGLE_PASS, DOOR_ANGLE_WARN)
  const obstacles = obstaclesFor(scene, door)
  if (sweep.blockerId !== null && sweep.contact) {
    const byWall = sweep.blockerId.startsWith(WALL_PREFIX)
    const blocker = [...obstacles, ...wallsFor(scene, door)].find((o) => o.id === sweep.blockerId)
    const fromWall =
      (sweep.contact.x - door.hinge.x) * door.closedDir.x + (sweep.contact.y - door.hinge.y) * door.closedDir.y
    return {
      ...base,
      status,
      value: angle,
      message: `Opens to ${angle}° of 90°. ${blocker?.label ?? 'An item'} stops it ${round(fromWall)} cm out from the wall it opens toward.`,
      involves: byWall ? [door.id] : [door.id, sweep.blockerId],
    }
  }
  const openEnd = leafEnd(door, 90)
  let nearest: { label: string; id: string; gap: number } | null = null
  for (const o of obstacles) {
    const gap = segmentQuadDistance(door.hinge, openEnd, o.shape)
    if (!nearest || gap < nearest.gap) {
      nearest = { label: o.label, id: o.id, gap }
    }
  }
  const tail = nearest ? `, with ${round(nearest.gap)} cm clear to ${nearest.label}.` : ' with nothing in the way.'
  return { ...base, status, value: angle, message: `Opens fully (90°)${tail}`, involves: [door.id] }
}

function passageResult(scene: Scene, door: SceneDoor, sweep: DoorSweepResult): CheckResult {
  const angle = door.swing === 'out' ? 90 : sweep.maxAngle
  const width = door.width * (1 - Math.cos((angle * Math.PI) / 180))
  const value = round(width, 1)
  return {
    id: `door-passage:${door.id}`,
    title: `${doorLabel(scene.room, door.wall)}: clear passage`,
    status: statusAtLeast(value, PASSAGE_PASS, PASSAGE_WARN),
    value,
    unit: 'cm',
    threshold: `pass from ${PASSAGE_PASS} cm, warn from ${PASSAGE_WARN} cm (rule of thumb)`,
    message: `${round(value)} cm clear to walk through with the door open as far as it goes.`,
    involves: [door.id],
  }
}

function inSector(door: SceneDoor, p: Vec2): boolean {
  const vx = p.x - door.hinge.x
  const vy = p.y - door.hinge.y
  const along = vx * door.closedDir.x + vy * door.closedDir.y
  const out = vx * door.openDir.x + vy * door.openDir.y
  return Math.hypot(vx, vy) < door.width - 1e-6 && along > 1e-6 && out > 1e-6
}

// Sampled, not exact: a 12×12 polar grid over one sector is enough to detect real overlaps.
function sectorsOverlap(a: SceneDoor, b: SceneDoor): boolean {
  for (let i = 1; i <= 12; i++) {
    for (let j = 1; j < 12; j++) {
      const r = (a.width * i) / 12.5
      const angle = (90 * j) / 12
      const end = leafEnd({ ...a, width: r }, angle)
      if (inSector(b, end)) {
        return true
      }
    }
  }
  return false
}

export function doorChecks(scene: Scene): CheckResult[] {
  const results: CheckResult[] = []
  for (const door of scene.doors) {
    const sweep = sweepSceneDoor(scene, door)
    results.push(swingResult(scene, door, sweep), passageResult(scene, door, sweep))
  }
  const inward = scene.doors.filter((d) => d.swing === 'in')
  for (let i = 0; i < inward.length; i++) {
    for (let j = i + 1; j < inward.length; j++) {
      const a = inward[i]
      const b = inward[j]
      if (a && b && (sectorsOverlap(a, b) || sectorsOverlap(b, a))) {
        results.push({
          id: `door-overlap:${a.id}:${b.id}`,
          title: 'Door swings overlap',
          status: 'warn',
          value: null,
          unit: 'cm',
          threshold: 'door swings should not share floor space',
          message: `The ${lowerFirst(doorLabel(scene.room, a.wall))} and the ${lowerFirst(doorLabel(scene.room, b.wall))} swing through the same floor space, so they can hit each other.`,
          involves: [a.id, b.id],
        })
      }
    }
  }
  return results
}
