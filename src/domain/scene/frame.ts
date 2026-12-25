import type { Box2, Box3 } from '../geometry/box'
import { quadBounds, turnedBounds, turnPoint, type Quad } from '../geometry/shape'
import type { Vec2, Workstation } from '../model'
import type { SceneWorkstation } from './types'

type Size = { w: number; d: number }

function pointToRoom(p: Vec2, size: Size, placement: Workstation['placement']): Vec2 {
  const bounds = turnedBounds(size.w, size.d, placement.rotation)
  const turned = turnPoint({ x: p.x - size.w / 2, y: p.y - size.d / 2 }, placement.rotation)
  return { x: placement.x + bounds.w / 2 + turned.x, y: placement.y + bounds.d / 2 + turned.y }
}

function localSize(ws: SceneWorkstation): Size {
  const [a, b, , d] = ws.shape
  return { w: Math.hypot(b.x - a.x, b.y - a.y), d: Math.hypot(d.x - a.x, d.y - a.y) }
}

function placementOf(ws: SceneWorkstation): Workstation['placement'] {
  return { x: ws.footprint.x, y: ws.footprint.y, rotation: ws.rotation }
}

/** A point in a resolved workstation's local frame, in room coordinates. */
export function localPointToRoom(ws: SceneWorkstation, p: Vec2): Vec2 {
  return pointToRoom(p, localSize(ws), placementOf(ws))
}

/** A local box of a resolved workstation, turned into room coordinates. */
export function workstationToRoomShape(ws: SceneWorkstation, box: Box2): Quad {
  return localToRoomShape(box, localSize(ws), placementOf(ws))
}

/** The straight box around a local box of a resolved workstation, in room coordinates. */
export function workstationToRoom(ws: SceneWorkstation, box: Box3): Box3 {
  return localToRoom(box, localSize(ws), placementOf(ws))
}

/** Local frame: x along the desk from its left end seen from the chair, y from the back edge toward the user. */
export function localToRoomShape(box: Box2, size: Size, placement: Workstation['placement']): Quad {
  const at = (x: number, y: number): Vec2 => pointToRoom({ x, y }, size, placement)
  return [at(box.x, box.y), at(box.x + box.w, box.y), at(box.x + box.w, box.y + box.d), at(box.x, box.y + box.d)]
}

export function localQuadToRoom(q: Quad, size: Size, placement: Workstation['placement']): Quad {
  const [a, b, c, d] = q
  return [pointToRoom(a, size, placement), pointToRoom(b, size, placement), pointToRoom(c, size, placement), pointToRoom(d, size, placement)]
}

export function localToRoom(box: Box3, size: Size, placement: Workstation['placement']): Box3 {
  const b = quadBounds(localToRoomShape(box, size, placement))
  return { x: b.x, y: b.y, z: box.z, w: b.w, d: b.d, h: box.h }
}
