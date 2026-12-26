import { quadBounds, turnedBounds, turnedRect, type Quad } from '../geometry/shape'
import { defaultPerson } from '../../data/workstation'
import type { Door, FurnitureItem, Layout, Person, Room, Vec2, Wall } from '../model'
import { distinctLabels } from '../labels'
import { pointOnWall, wallBearing, wallFrame } from '../walls'
import { workstationSize } from '../workstation'
import { normaliseAngle } from '../geometry/angle'
import { localQuadToRoom, localToRoomShape } from './frame'
import { layoutWorkstation, partShape } from './workstationLayout'
import type { Scene, SceneBox, SceneDoor } from './types'

function vec(x: number, y: number): Vec2 {
  // `+ 0` turns -0 into 0 so vectors compare cleanly
  return { x: x + 0, y: y + 0 }
}

/** A strip lying against a wall: back edge on the wall, front edge `depth` into the room. */
export function wallStripShape(room: Room, wall: Wall, offset: number, width: number, depth: number): Quad {
  const { inward } = wallFrame(room, wall)
  const p = pointOnWall(room, wall, offset)
  const q = pointOnWall(room, wall, offset + width)
  return [vec(p.x, p.y), vec(q.x, q.y), vec(q.x + inward.x * depth, q.y + inward.y * depth), vec(p.x + inward.x * depth, p.y + inward.y * depth)]
}

function resolveItem(room: Room, item: FurnitureItem, label: string): SceneBox {
  const colour = item.color ? { color: item.color } : {}
  if (item.layer === 'wall' && item.wall) {
    const shape = wallStripShape(room, item.wall.wall, item.wall.offset, item.w, item.d)
    return {
      id: item.id,
      sourceId: item.id,
      role: 'wall-item',
      label,
      kind: item.kind,
      ...colour,
      box: { ...quadBounds(shape), z: item.wall.z, h: item.h },
      shape,
      angle: wallBearing(room, item.wall.wall),
      wall: item.wall.wall,
    }
  }
  const bounds = { x: item.x, y: item.y, ...turnedBounds(item.w, item.d, item.rotation) }
  return {
    id: item.id,
    sourceId: item.id,
    role: item.layer === 'rug' ? 'rug' : 'furniture',
    label,
    kind: item.kind,
    ...colour,
    box: { ...bounds, z: 0, h: item.h },
    shape: turnedRect(bounds, item.w, item.d, item.rotation),
    angle: item.rotation,
    rotation: item.rotation,
  }
}

function resolveDoor(room: Room, door: Door): SceneDoor {
  const { dir, inward } = wallFrame(room, door.wall)
  const atStart = door.hinge === 'start'
  const hinge = pointOnWall(room, door.wall, atStart ? door.offset : door.offset + door.width)
  const sign = atStart ? 1 : -1
  const open = door.swing === 'in' ? 1 : -1
  return {
    id: door.id,
    wall: door.wall,
    hinge: vec(hinge.x, hinge.y),
    closedDir: vec(dir.x * sign, dir.y * sign),
    openDir: vec(inward.x * open, inward.y * open),
    width: door.width,
    height: door.height,
    swing: door.swing,
  }
}

export function resolveScene(layout: Layout, person: Person = defaultPerson()): Scene {
  const { room } = layout
  const labels = distinctLabels(layout)
  const scene: Scene = { room, boxes: [], doors: [], windows: [], passages: [], patios: [], workstations: [], person }

  for (const opening of layout.openings) {
    const from = pointOnWall(room, opening.wall, opening.offset)
    const to = pointOnWall(room, opening.wall, opening.offset + opening.width)
    if (opening.kind === 'door') {
      scene.doors.push(resolveDoor(room, opening))
    } else if (opening.kind === 'window') {
      scene.windows.push({ id: opening.id, wall: opening.wall, from, to, sill: opening.sill, height: opening.height })
    } else if (opening.kind === 'patio') {
      const middle = pointOnWall(room, opening.wall, opening.offset + opening.width / 2)
      const [clearFrom, clearTo] = opening.opens === 'start' ? [from, middle] : [middle, to]
      scene.patios.push({ id: opening.id, wall: opening.wall, from, to, height: opening.height, clearFrom, clearTo })
    } else {
      scene.passages.push({ id: opening.id, wall: opening.wall, from, to, height: opening.height })
    }
  }

  for (const feature of layout.wallFeatures) {
    const shape = wallStripShape(room, feature.wall, feature.offset, feature.width, feature.protrusion)
    scene.boxes.push({
      id: feature.id,
      sourceId: feature.id,
      role: 'wall-feature',
      label: labels.get(feature.id)!,
      kind: null,
      box: { ...quadBounds(shape), z: feature.z, h: feature.height },
      shape,
      angle: wallBearing(room, feature.wall),
      wall: feature.wall,
      feature: { kind: feature.kind, wall: feature.wall },
    })
  }

  for (const item of layout.items) {
    scene.boxes.push(resolveItem(room, item, labels.get(item.id)!))
  }

  for (const ws of layout.workstations) {
    const local = layoutWorkstation(ws)
    const size = workstationSize(ws)
    const shape = localToRoomShape({ x: 0, y: 0, w: size.w, d: size.d }, size, ws.placement)
    scene.workstations.push({ ...local, label: labels.get(ws.id)!, footprint: quadBounds(shape), shape })
    for (const part of local.parts) {
      const turnedShape = part.turn ? localQuadToRoom(partShape(part), size, ws.placement) : localToRoomShape(part.box, size, ws.placement)
      const b = quadBounds(turnedShape)
      scene.boxes.push({
        id: part.id,
        sourceId: ws.id,
        role: part.role,
        label: part.label,
        kind: null,
        ...(part.role === 'desk-top' && ws.desk.color ? { color: ws.desk.color } : {}),
        box: { ...b, z: part.box.z, h: part.box.h },
        shape: turnedShape,
        angle: normaliseAngle(ws.placement.rotation + (part.turn ?? 0)),
        workstationId: ws.id,
      })
    }
  }
  return scene
}
