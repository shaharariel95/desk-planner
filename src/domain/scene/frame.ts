import type { Box3 } from '../geometry/box'
import type { RightAngle, Vec2, Workstation } from '../model'
import type { SceneWorkstation } from './types'

function pointToRoom(p: Vec2, size: { w: number; d: number }, placement: Workstation['placement']): Vec2 {
  const { x, y, rotation } = placement
  switch (rotation as RightAngle) {
    case 0:
      return { x: x + p.x, y: y + p.y }
    case 90:
      return { x: x + size.d - p.y, y: y + p.x }
    case 180:
      return { x: x + size.w - p.x, y: y + size.d - p.y }
    case 270:
      return { x: x + p.y, y: y + size.w - p.x }
  }
}

/** A box in a resolved workstation's local frame, in room coordinates. */
export function workstationToRoom(ws: SceneWorkstation, box: Box3): Box3 {
  const turned = ws.rotation === 90 || ws.rotation === 270
  const size = { w: turned ? ws.footprint.d : ws.footprint.w, d: turned ? ws.footprint.w : ws.footprint.d }
  return localToRoom(box, size, { x: ws.footprint.x, y: ws.footprint.y, rotation: ws.rotation })
}

/** Local frame: x along the desk from its left end seen from the chair, y from the back edge toward the user. */
export function localToRoom(box: Box3, size: { w: number; d: number }, placement: Workstation['placement']): Box3 {
  const a = pointToRoom({ x: box.x, y: box.y }, size, placement)
  const b = pointToRoom({ x: box.x + box.w, y: box.y + box.d }, size, placement)
  return { x: Math.min(a.x, b.x) + 0, y: Math.min(a.y, b.y) + 0, z: box.z, w: Math.abs(b.x - a.x), d: Math.abs(b.y - a.y), h: box.h }
}
