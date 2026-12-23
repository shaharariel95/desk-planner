import type { CheckResult } from '../../domain/checks/types'
import { elevationOf } from '../../domain/elevation'
import type { Layout } from '../../domain/model'
import type { Scene } from '../../domain/scene/types'
import { formatLength, type Units } from '../../domain/units'
import { roomBounds, roomWalls, wallName } from '../../domain/walls'
import { STATUS_WORD } from '../../ui/announceChanges'
import { formatCheckValue } from '../../ui/formatCheck'
import { TitleBlock } from '../../ui/TitleBlock'
import { initialEditorState } from '../../state/reducer'
import { useElevationModule } from '../elevation/loadElevation'
import { PRINT_PLAN_MARGIN } from '../margins'
import { PlanView } from '../plan/PlanView'
import { ELEVATION_CELL_MM, elevationDrawingCm, mmFor, planDrawingCm, printScale, sizeAt, type PrintScale } from './printScale'
import './PrintSheet.css'

const BAR_SEGMENTS = 10

interface PrintSheetProps {
  scene: Scene
  checks: CheckResult[]
  units: Units
  layout: Layout
}

function scaleText(s: PrintScale): string {
  return s.toScale ? `Scale 1:${s.scale}` : 'Not to scale'
}

function ScaleBar({ scale, units }: { scale: number; units: Units }) {
  const half = units === 'cm' ? '50 cm' : formatLength(50, units)
  const whole = units === 'cm' ? '1 m' : formatLength(100, units)
  const segment = 100 / BAR_SEGMENTS
  return (
    <div className="scale-bar" style={{ width: `${mmFor(100, scale)}mm` }}>
      <svg viewBox={`0 0 100 ${segment / 2}`} preserveAspectRatio="none" style={{ width: `${mmFor(100, scale)}mm`, height: '2mm' }} aria-hidden="true">
        {Array.from({ length: BAR_SEGMENTS }, (_, i) => (
          <rect key={i} x={i * segment} y={0} width={segment} height={segment / 2} className={i % 2 === 0 ? 'bar-dark' : 'bar-light'} />
        ))}
      </svg>
      <span className="bar-start">0</span>
      <span className="bar-mid">{half}</span>
      <span className="bar-end">{whole}</span>
    </div>
  )
}

export function PrintSheet({ scene, checks, units, layout }: PrintSheetProps) {
  const elevation = useElevationModule()
  const bounds = roomBounds(scene.room)
  const planCm = planDrawingCm({ width: bounds.w, depth: bounds.d })
  const planScale = printScale(planCm)
  const elevations = roomWalls(scene.room).map(({ id: wall }) => {
    const e = elevationOf(scene, wall)
    return { wall, cm: elevationDrawingCm(e.length, e.height) }
  })
  const elevationScale = printScale(
    { width: Math.max(...elevations.map((e) => e.cm.width)), height: Math.max(...elevations.map((e) => e.cm.height)) },
    ELEVATION_CELL_MM,
  )
  const state = { ...initialEditorState(), layout, units }

  return (
    <div className="print-sheet">
      <section className="print-page" aria-labelledby="print-plan-heading">
        <h2 id="print-plan-heading">Plan</h2>
        <div className="print-plan" inert>
          <PlanView
            scene={scene}
            checks={checks}
            state={state}
            dispatch={() => {}}
            description=""
            margin={PRINT_PLAN_MARGIN}
            size={sizeAt(planCm, planScale.scale)}
            detail="always"
          />
        </div>
        <p className="print-scale">{scaleText(planScale)}</p>
        {planScale.toScale && <ScaleBar scale={planScale.scale} units={units} />}
        <TitleBlock layout={layout} checks={checks} units={units} drawing="plan view" />
        <h3>Checks</h3>
        <ul className="print-checks">
          {checks.map((c) => {
            const value = formatCheckValue(c, units)
            return (
              <li key={c.id}>
                {STATUS_WORD[c.status]}: {c.title}
                {value && ` ${value}`}
              </li>
            )
          })}
        </ul>
      </section>
      <section className="print-page" aria-labelledby="print-elevations-heading">
        <h2 id="print-elevations-heading">Wall elevations</h2>
        <p className="print-scale">{scaleText(elevationScale)}</p>
        <div className="print-elevations">
          {elevations.map((e) => (
            <figure key={e.wall}>
              {elevation && (
                <elevation.ElevationDrawing scene={scene} checks={checks} wall={e.wall} units={units} size={sizeAt(e.cm, elevationScale.scale)} detail="always" />
              )}
              <figcaption aria-hidden="true">{wallName(scene.room, e.wall)}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  )
}
