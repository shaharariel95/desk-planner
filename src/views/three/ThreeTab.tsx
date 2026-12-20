import { lazy, Suspense, useId, useState } from 'react'
import type { CheckResult } from '../../domain/checks/types'
import type { Scene } from '../../domain/scene/types'
import type { Units } from '../../domain/units'
import { cameraFor, type CameraPreset } from './cameras'
import { canUseWebGL } from './env'
import { ErrorBoundary } from './ErrorBoundary'
import './ThreeTab.css'

const ThreeView = lazy(() => import('./ThreeView'))

const PRESETS: { preset: CameraPreset; label: string }[] = [
  { preset: 'isometric', label: 'Isometric' },
  { preset: 'top', label: 'Top' },
  { preset: 'front', label: 'Front' },
  { preset: 'chair', label: 'From the chair' },
]

interface CameraPresetsProps {
  scene: Scene
  preset: CameraPreset
  onPreset: (preset: CameraPreset) => void
}

export function CameraPresets({ scene, preset, onPreset }: CameraPresetsProps) {
  const hasChair = cameraFor(scene, 'chair') !== null
  return (
    <div className="camera-presets">
      <div role="group" aria-label="Camera" className="button-row">
        {PRESETS.filter((p) => p.preset !== 'chair' || hasChair).map((p) => (
          <button key={p.preset} type="button" className="chip" aria-pressed={p.preset === preset} onClick={() => onPreset(p.preset)}>
            {p.label}
          </button>
        ))}
      </div>
      {!hasChair && <p className="hint">Add a workstation with a chair to see the view from the chair.</p>}
    </div>
  )
}

interface ThreeTabProps {
  scene: Scene
  checks: CheckResult[]
  units: Units
  description: string
  webgl?: boolean
}

export function ThreeTab({ scene, checks, units, description, webgl = canUseWebGL() }: ThreeTabProps) {
  const descId = useId()
  const [chosen, setChosen] = useState<CameraPreset>('isometric')
  const [request, setRequest] = useState(0)
  const pick = (p: CameraPreset) => {
    setChosen(p)
    setRequest((r) => r + 1)
  }
  const preset = chosen === 'chair' && cameraFor(scene, 'chair') === null ? 'isometric' : chosen
  if (!webgl) {
    return (
      <p className="three-message">
        The 3D view needs WebGL, which this browser has turned off or doesn&apos;t support. The plan and wall elevations still work.
      </p>
    )
  }
  return (
    <div className="three-tab">
      <CameraPresets scene={scene} preset={preset} onPreset={pick} />
      <figure className="three-figure" aria-label="3D view of the room" aria-describedby={descId}>
        <p id={descId} className="visually-hidden">
          {description}
        </p>
        <ErrorBoundary fallback={<p className="three-message">The 3D view couldn&apos;t start. The plan and wall elevations still work.</p>}>
          <Suspense fallback={<p className="three-message">Loading the 3D view…</p>}>
            <ThreeView scene={scene} checks={checks} units={units} preset={preset} request={request} />
          </Suspense>
        </ErrorBoundary>
      </figure>
    </div>
  )
}
