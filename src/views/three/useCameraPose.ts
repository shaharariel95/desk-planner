import { useState } from 'react'
import type { Scene } from '../../domain/scene/types'
import { cameraFor, type CameraPose, type CameraPreset } from './cameras'

interface Applied {
  preset: CameraPreset
  request: number
  pose: CameraPose | null
}

function poseFor(scene: Scene, preset: CameraPreset): CameraPose | null {
  return cameraFor(scene, preset) ?? cameraFor(scene, 'isometric')
}

/** The preset's pose, recomputed only when a preset is picked, so layout edits leave the user's view alone. */
export function useCameraPose(scene: Scene, preset: CameraPreset, request: number): CameraPose | null {
  const [applied, setApplied] = useState<Applied>(() => ({ preset, request, pose: poseFor(scene, preset) }))
  if (applied.preset !== preset || applied.request !== request) {
    const next = { preset, request, pose: poseFor(scene, preset) }
    setApplied(next)
    return next.pose
  }
  return applied.pose
}
