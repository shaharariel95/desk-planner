import type { Quad } from './geometry/shape'
import type { Vec2, Wall } from './model'
import type { Scene, SceneRole } from './scene/types'
import { wallFrame, wallLength, type WallFrame } from './walls'

/** How far from a wall an item can stand and still show in that wall's elevation (spec §14, "~60 cm"). */
export const ELEVATION_DEPTH = 60

const EPS = 1e-6

/** `u` runs left to right as seen from inside the room, `z` up. */
export interface ElevationRect {
  u: number
  z: number
  w: number
  h: number
}

export interface ElevationFace extends ElevationRect {
  id: string
  sourceId: string
  role: SceneRole
  label: string
  /** Gap between the wall and the box. */
  distance: number
  /** Distance from the wall to the box's side facing the viewer. */
  front: number
}

export interface ElevationOpening extends ElevationRect {
  id: string
  kind: 'door' | 'window' | 'passage' | 'patio'
  hinge: 'left' | 'right' | null
}

export interface Elevation {
  wall: Wall
  length: number
  height: number
  openings: ElevationOpening[]
  faces: ElevationFace[]
}

function along(frame: WallFrame, p: Vec2): number {
  return (p.x - frame.start.x) * frame.dir.x + (p.y - frame.start.y) * frame.dir.y
}

function span(frame: WallFrame, a: Vec2, b: Vec2): { u: number; w: number } {
  const ua = along(frame, a)
  const ub = along(frame, b)
  return { u: Math.min(ua, ub), w: Math.abs(ub - ua) }
}

/** The shape seen from the wall: its depth range and its span along the wall, clipped to [0, length]. */
function faceOn(frame: WallFrame, length: number, shape: Quad): { distance: number; front: number; u: number; w: number } | null {
  const depths = shape.map((p) => (p.x - frame.start.x) * frame.inward.x + (p.y - frame.start.y) * frame.inward.y + 0)
  const us = shape.map((p) => along(frame, p))
  const u0 = Math.max(0, Math.min(...us))
  const u1 = Math.min(length, Math.max(...us))
  const front = Math.max(...depths)
  if (u1 - u0 <= EPS || front <= EPS) {
    return null
  }
  return { distance: Math.min(...depths), front, u: u0 + 0, w: u1 - u0 }
}

function openingsOn(scene: Scene, wall: Wall, frame: WallFrame): ElevationOpening[] {
  const openings: ElevationOpening[] = []
  for (const door of scene.doors.filter((d) => d.wall === wall)) {
    const end = { x: door.hinge.x + door.closedDir.x * door.width, y: door.hinge.y + door.closedDir.y * door.width }
    const hinge = along(frame, door.hinge) < along(frame, end) ? 'left' : 'right'
    openings.push({ id: door.id, kind: 'door', hinge, ...span(frame, door.hinge, end), z: 0, h: door.height })
  }
  for (const win of scene.windows.filter((w) => w.wall === wall)) {
    openings.push({ id: win.id, kind: 'window', hinge: null, ...span(frame, win.from, win.to), z: win.sill, h: win.height })
  }
  for (const p of scene.passages.filter((x) => x.wall === wall)) {
    openings.push({ id: p.id, kind: 'passage', hinge: null, ...span(frame, p.from, p.to), z: 0, h: p.height })
  }
  for (const p of scene.patios.filter((x) => x.wall === wall)) {
    openings.push({ id: p.id, kind: 'patio', hinge: null, ...span(frame, p.from, p.to), z: 0, h: p.height })
  }
  return openings.sort((a, b) => a.u - b.u)
}

export function elevationOf(scene: Scene, wall: Wall): Elevation {
  const frame = wallFrame(scene.room, wall)
  const length = wallLength(scene.room, wall)
  const faces: ElevationFace[] = []
  for (const b of scene.boxes) {
    if (b.role === 'rug' || (b.role === 'wall-feature' && b.feature?.wall !== wall)) {
      continue
    }
    const face = faceOn(frame, length, b.shape)
    if (!face || face.distance > ELEVATION_DEPTH) {
      continue
    }
    faces.push({ id: b.id, sourceId: b.sourceId, role: b.role, label: b.label, ...face, z: b.box.z, h: b.box.h })
  }
  faces.sort((a, b) => a.front - b.front)
  return { wall, length, height: scene.room.height, openings: openingsOn(scene, wall, frame), faces }
}

export function wallPanels(e: Pick<Elevation, 'length' | 'height' | 'openings'>): ElevationRect[] {
  const panels: ElevationRect[] = []
  const add = (r: ElevationRect): void => {
    if (r.w > 0 && r.h > 0) {
      panels.push(r)
    }
  }
  let cursor = 0
  for (const o of [...e.openings].sort((a, b) => a.u - b.u)) {
    const start = Math.max(o.u, cursor)
    const end = Math.min(o.u + o.w, e.length)
    if (end <= start) {
      continue
    }
    add({ u: cursor, z: 0, w: start - cursor, h: e.height })
    const top = Math.min(o.z + o.h, e.height)
    add({ u: start, z: 0, w: end - start, h: o.z })
    add({ u: start, z: top, w: end - start, h: e.height - top })
    cursor = end
  }
  add({ u: cursor, z: 0, w: e.length - cursor, h: e.height })
  return panels
}
