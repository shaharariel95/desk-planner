import { seatedEyeHeight } from '../../domain/ergonomics'
import { workstationToRoom } from '../../domain/scene/frame'
import type { Scene } from '../../domain/scene/types'
import { roomBounds } from '../../domain/walls'
import { M, toThree, type Triple } from './space'

export type CameraPreset = 'isometric' | 'top' | 'front' | 'chair'

export interface CameraPose {
  position: Triple
  target: Triple
  /** Vertical field of view, degrees. */
  fov: number
  /** Turn in place, like a head, instead of orbiting the room. */
  lookAround: boolean
}

const FRONT_CAMERA_HEIGHT = 160
const CHAIR_LOOK_DROP = 15
const OUTSIDE_FOV = 45
const CHAIR_FOV = 75
const PIVOT_AHEAD = 1
const TOP_MARGIN = 1.15

function chairPose(scene: Scene): CameraPose | null {
  const ws = scene.workstations.find((s) => s.chair !== null)
  if (!ws?.chair) {
    return null
  }
  const cx = ws.chair.x + ws.chair.w / 2
  const eye = seatedEyeHeight(scene.person)
  const at = (y: number, z: number) => {
    const p = workstationToRoom(ws, { x: cx, y, z, w: 0, d: 0, h: 0 })
    return toThree({ x: p.x, y: p.y, z })
  }
  const position = at(ws.desk.depth + scene.person.eyeBeyondDeskEdge, eye)
  const look = at(0, eye - CHAIR_LOOK_DROP)
  const dir = look.map((v, i) => v - (position[i] ?? 0))
  const step = (PIVOT_AHEAD * M) / Math.hypot(...dir)
  const target = position.map((v, i) => v + (dir[i] ?? 0) * step) as Triple
  return { position, target, fov: CHAIR_FOV, lookAround: true }
}

export function cameraFor(scene: Scene, preset: CameraPreset): CameraPose | null {
  const { x, y, w, d } = roomBounds(scene.room)
  const h = scene.room.height
  const span = Math.max(w, d)
  const target = toThree({ x: x + w / 2, y: y + d / 2, z: h / 2 })
  switch (preset) {
    case 'isometric':
      return { position: toThree({ x: x + 1.6 * w, y: y + 1.6 * d, z: 2.2 * h }), target, fov: OUTSIDE_FOV, lookAround: false }
    case 'top':
      return { position: toThree({ x: x + w / 2, y: y + d / 2 + 1, z: h + (TOP_MARGIN * span) / 2 / Math.tan(((OUTSIDE_FOV / 2) * Math.PI) / 180) }), target, fov: OUTSIDE_FOV, lookAround: false }
    case 'front':
      return { position: toThree({ x: x + w / 2, y: y + d + 0.9 * span, z: FRONT_CAMERA_HEIGHT }), target, fov: OUTSIDE_FOV, lookAround: false }
    case 'chair':
      return chairPose(scene)
  }
}
