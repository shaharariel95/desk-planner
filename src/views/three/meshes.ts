import type { CheckResult, CheckStatus } from '../../domain/checks/types'
import { elevationOf, wallPanels } from '../../domain/elevation'
import { quadSize } from '../../domain/geometry/shape'
import type { Room, Wall } from '../../domain/model'
import type { Scene, SceneRole } from '../../domain/scene/types'
import { roomBounds, roomWalls, wallBearing } from '../../domain/walls'
import { partStatus, worstStatusById } from '../status'
import { metres, toThree, type Triple } from './space'

export type Tone = 'furniture' | 'rug' | 'wall-item' | 'feature' | 'desk' | 'leg' | 'computer' | 'screen' | 'stand' | 'chair'

export interface MeshSpec {
  id: string
  sourceId: string
  tone: Tone
  /** Centre of the box. */
  position: Triple
  /** True size, before the turn. */
  size: Triple
  rotationY: number
  status: CheckStatus | null
}

export interface PlaneSpec {
  id: string
  position: Triple
  size: [number, number]
  rotationY: number
}

const TONES: Record<SceneRole, Tone> = {
  furniture: 'furniture',
  rug: 'rug',
  'wall-item': 'wall-item',
  'wall-feature': 'feature',
  'desk-top': 'desk',
  leg: 'leg',
  tower: 'computer',
  mini: 'computer',
  laptop: 'computer',
  'under-desk': 'furniture',
  'monitor-panel': 'screen',
  'monitor-stand': 'stand',
  chair: 'chair',
}

/** Rotation about Y that turns a plane's +Z normal to face into the room from this wall, in (−π, π]. */
function facing(room: Room, wall: Wall): number {
  const bearing = wallBearing(room, wall)
  const turn = bearing > 180 ? 360 - bearing : -bearing
  return (turn * Math.PI) / 180 + 0
}

export function sceneMeshes(scene: Scene, checks: CheckResult[]): MeshSpec[] {
  const status = worstStatusById(checks)
  const workstationIds = new Set(scene.workstations.map((ws) => ws.id))
  return scene.boxes.map((b) => {
    const { x, y, z, w, d, h } = b.box
    const size = quadSize(b.shape)
    return {
      id: b.id,
      sourceId: b.sourceId,
      tone: TONES[b.role],
      position: toThree({ x: x + w / 2, y: y + d / 2, z: z + h / 2 }),
      size: [metres(size.w), metres(h), metres(size.d)],
      rotationY: b.angle === 0 ? 0 : (-b.angle * Math.PI) / 180,
      status: partStatus(status, workstationIds, b),
    }
  })
}

export function wallPlanes(scene: Scene): PlaneSpec[] {
  return roomWalls(scene.room).flatMap(({ id: wall, start, dir }) => {
    return wallPanels(elevationOf(scene, wall)).map((p, i) => {
      const along = p.u + p.w / 2
      return {
        id: `${wall}-${i}`,
        position: toThree({ x: start.x + dir.x * along, y: start.y + dir.y * along, z: p.z + p.h / 2 }),
        size: [metres(p.w), metres(p.h)],
        rotationY: facing(scene.room, wall),
      }
    })
  })
}

export function floorPlane(scene: Scene): { position: Triple; size: [number, number] } {
  const { w: width, d: depth } = roomBounds(scene.room)
  return { position: toThree({ x: width / 2, y: depth / 2, z: 0 }), size: [metres(width), metres(depth)] }
}
