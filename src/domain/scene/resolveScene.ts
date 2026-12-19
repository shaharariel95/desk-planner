import { rotatedFootprint, type Box2 } from '../geometry/box'
import { defaultPerson } from '../../data/workstation'
import type { Door, FurnitureItem, Layout, Person, Room, Vec2, Wall } from '../model'
import { pointOnWall, wallFrame } from '../walls'
import { workstationSize } from '../workstation'
import { localToRoom } from './frame'
import { layoutWorkstation } from './workstationLayout'
import type { Scene, SceneBox, SceneDoor } from './types'

function vec(x: number, y: number): Vec2 {
  // `+ 0` turns -0 into 0 so vectors compare cleanly
  return { x: x + 0, y: y + 0 }
}

export function wallStripFootprint(room: Room, wall: Wall, offset: number, width: number, depth: number): Box2 {
  const { inward } = wallFrame(room, wall)
  const p = pointOnWall(room, wall, offset)
  const q = pointOnWall(room, wall, offset + width)
  const xs = [p.x, q.x, p.x + inward.x * depth, q.x + inward.x * depth]
  const ys = [p.y, q.y, p.y + inward.y * depth, q.y + inward.y * depth]
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, d: Math.max(...ys) - y }
}

function resolveItem(room: Room, item: FurnitureItem): SceneBox {
  if (item.layer === 'wall' && item.wall) {
    const footprint = wallStripFootprint(room, item.wall.wall, item.wall.offset, item.w, item.d)
    return {
      id: item.id,
      sourceId: item.id,
      role: 'wall-item',
      label: item.label,
      kind: item.kind,
      box: { ...footprint, z: item.wall.z, h: item.h },
    }
  }
  const { w, d } = rotatedFootprint(item.w, item.d, item.rotation)
  return {
    id: item.id,
    sourceId: item.id,
    role: item.layer === 'rug' ? 'rug' : 'furniture',
    label: item.label,
    kind: item.kind,
    box: { x: item.x, y: item.y, w, d, z: 0, h: item.h },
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
  const scene: Scene = { room, boxes: [], doors: [], windows: [], passages: [], workstations: [], person }

  for (const opening of layout.openings) {
    const from = pointOnWall(room, opening.wall, opening.offset)
    const to = pointOnWall(room, opening.wall, opening.offset + opening.width)
    if (opening.kind === 'door') {
      scene.doors.push(resolveDoor(room, opening))
    } else if (opening.kind === 'window') {
      scene.windows.push({ id: opening.id, wall: opening.wall, from, to, sill: opening.sill, height: opening.height })
    } else {
      scene.passages.push({ id: opening.id, wall: opening.wall, from, to, height: opening.height })
    }
  }

  for (const feature of layout.wallFeatures) {
    const footprint = wallStripFootprint(room, feature.wall, feature.offset, feature.width, feature.protrusion)
    scene.boxes.push({
      id: feature.id,
      sourceId: feature.id,
      role: 'wall-feature',
      label: feature.label ?? feature.kind,
      kind: null,
      box: { ...footprint, z: feature.z, h: feature.height },
      feature: { kind: feature.kind, wall: feature.wall },
    })
  }

  for (const item of layout.items) {
    scene.boxes.push(resolveItem(room, item))
  }

  for (const ws of layout.workstations) {
    const local = layoutWorkstation(ws)
    const size = workstationSize(ws)
    const fp = localToRoom({ x: 0, y: 0, z: 0, w: size.w, d: size.d, h: 0 }, size, ws.placement)
    scene.workstations.push({ ...local, footprint: { x: fp.x, y: fp.y, w: fp.w, d: fp.d } })
    for (const part of local.parts) {
      scene.boxes.push({
        id: part.id,
        sourceId: ws.id,
        role: part.role,
        label: part.label,
        kind: null,
        box: localToRoom(part.box, size, ws.placement),
        workstationId: ws.id,
      })
    }
  }
  return scene
}
