import { seatedEyeHeight } from '../../domain/ergonomics'
import { workstationToRoom } from '../../domain/scene/frame'
import type { Scene } from '../../domain/scene/types'
import { toThree, type Triple } from './space'

export type CameraPreset = 'isometric' | 'top' | 'front' | 'chair'

export interface CameraPose {
  position: Triple
  target: Triple
  /** Vertical field of view, degrees. */
  fov: number
}

const FRONT_CAMERA_HEIGHT = 160
const CHAIR_LOOK_DROP = 15
const OUTSIDE_FOV = 45
const CHAIR_FOV = 75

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
  return { position: at(ws.desk.depth + scene.person.eyeBeyondDeskEdge, eye), target: at(0, eye - CHAIR_LOOK_DROP), fov: CHAIR_FOV }
}

export function cameraFor(scene: Scene, preset: CameraPreset): CameraPose | null {
  const { width: w, depth: d, height: h } = scene.room
  const span = Math.max(w, d)
  const target = toThree({ x: w / 2, y: d / 2, z: h / 2 })
  switch (preset) {
    case 'isometric':
      return { position: toThree({ x: 1.6 * w, y: 1.6 * d, z: 2.2 * h }), target, fov: OUTSIDE_FOV }
    case 'top':
      return { position: toThree({ x: w / 2, y: d / 2 + 1, z: 1.8 * span }), target, fov: OUTSIDE_FOV }
    case 'front':
      return { position: toThree({ x: w / 2, y: d + 0.9 * span, z: FRONT_CAMERA_HEIGHT }), target, fov: OUTSIDE_FOV }
    case 'chair':
      return chairPose(scene)
  }
}
