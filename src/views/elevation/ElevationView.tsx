import { useId, useRef } from 'react'
import type { CheckResult } from '../../domain/checks/types'
import { describeElevation } from '../../domain/describe'
import { elevationOf, wallPanels, type ElevationOpening } from '../../domain/elevation'
import type { Vec2, Wall } from '../../domain/model'
import type { Scene } from '../../domain/scene/types'
import { formatLength, type Units } from '../../domain/units'
import { roomWalls, wallFrame, wallName } from '../../domain/walls'
import { Dimension } from '../Dimension'
import { ELEVATION_MARGIN } from '../margins'
import type { DimLine } from '../plan/dimensions'
import { DETAIL_MIN_PX_PER_CM } from '../plan/ItemDetail'
import { useScreenScale } from '../plan/useScreenScale'
import { partStatus, worstStatusById } from '../status'
import { tintStyle } from '../tint'
import { elevationSymbolFor } from './elevationSymbolFor'
import { FaceDetail } from './FaceDetail'
import './ElevationView.css'

const MARGIN = ELEVATION_MARGIN
const LABEL_SIZE = 5

// Atkinson Hyperlegible averages about 0.55 em per character.
function labelFits(label: string, w: number, h: number): boolean {
  return label.length * LABEL_SIZE * 0.55 <= w - 4 && h >= LABEL_SIZE + 3
}

function dim(from: Vec2, to: Vec2, offset: number): DimLine {
  return { from, to, offset, label: Math.round(Math.hypot(to.x - from.x, to.y - from.y) * 10) / 10 }
}

function doorSwing(o: ElevationOpening, height: number): string {
  const top = height - o.z - o.h
  const bottom = height - o.z
  const mid = (top + bottom) / 2
  const free = o.hinge === 'right' ? o.u : o.u + o.w
  const hinged = o.hinge === 'right' ? o.u + o.w : o.u
  return `M ${free} ${top} L ${hinged} ${mid} L ${free} ${bottom}`
}

interface ElevationViewProps {
  scene: Scene
  checks: CheckResult[]
  wall: Wall
  onWall: (wall: Wall) => void
  units: Units
}

export function ElevationView({ scene, checks, wall, onWall, units }: ElevationViewProps) {
  const id = useId()
  return (
    <div className="elevation">
      <fieldset className="wall-picker">
        <legend>Looking at</legend>
        {roomWalls(scene.room).map(({ id: w, name }) => (
          <label key={w}>
            <input type="radio" name={`${id}-wall`} value={w} checked={w === wall} onChange={() => onWall(w)} />
            {name}
          </label>
        ))}
      </fieldset>
      <ElevationDrawing scene={scene} checks={checks} wall={wall} units={units} />
    </div>
  )
}

interface ElevationDrawingProps {
  scene: Scene
  checks: CheckResult[]
  wall: Wall
  units: Units
  size?: { width: string; height: string }
  /** 'always' draws face symbols however small the drawing is on screen (print). */
  detail?: 'auto' | 'always'
}

export function ElevationDrawing({ scene, checks, wall, units, size, detail = 'auto' }: ElevationDrawingProps) {
  const id = useId()
  const facesRef = useRef<SVGGElement | null>(null)
  const pxPerCm = useScreenScale(facesRef)
  const fine = detail === 'always' || pxPerCm >= DETAIL_MIN_PX_PER_CM
  const frame = wallFrame(scene.room, wall)
  const legsOf = new Map(scene.workstations.map((ws) => [ws.id, ws.desk.legs.pattern]))
  const e = elevationOf(scene, wall)
  const status = worstStatusById(checks)
  const workstationIds = new Set(scene.workstations.map((ws) => ws.id))
  const H = e.height
  const svgY = (z: number): number => H - z
  const dims: DimLine[] = [dim({ x: e.length, y: H }, { x: 0, y: H }, 16), dim({ x: 0, y: H }, { x: 0, y: 0 }, 16)]
  for (const o of e.openings) {
    if (o.kind === 'window' && o.z > 0) {
      dims.push(dim({ x: o.u + o.w, y: svgY(o.z) }, { x: o.u + o.w, y: H }, 6))
    }
  }
  return (
    <svg
      className="elevation-drawing"
      viewBox={`${-MARGIN} ${-MARGIN / 2} ${e.length + MARGIN * 1.5} ${H + MARGIN * 1.5}`}
      style={size}
      data-detail={fine ? 'fine' : 'coarse'}
      role="img"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
    >
      <title id={`${id}-title`}>
        {wallName(scene.room, wall)} elevation, {formatLength(e.length, units)} by {formatLength(H, units)}
      </title>
      <desc id={`${id}-desc`}>{describeElevation(scene, wall, units)}</desc>
      {wallPanels(e).map((p, i) => (
        <rect key={i} x={p.u} y={svgY(p.z + p.h)} width={p.w} height={p.h} className="el-wall" style={tintStyle(scene.room.wallColor)} />
      ))}
      <rect x={0} y={0} width={e.length} height={H} className="el-outline" />
      {e.openings.map((o) => (
        <g key={o.id} className={`el-opening el-${o.kind}`}>
          <rect x={o.u} y={svgY(o.z + o.h)} width={o.w} height={o.h} />
          {o.kind === 'door' && <path d={doorSwing(o, H)} className="el-door-swing" />}
          {o.kind === 'window' && <line x1={o.u - 3} y1={svgY(o.z)} x2={o.u + o.w + 3} y2={svgY(o.z)} className="el-sill" />}
          {o.kind === 'patio' && <line x1={o.u + o.w / 2} y1={svgY(o.h)} x2={o.u + o.w / 2} y2={svgY(0)} className="el-mullion" />}
        </g>
      ))}
      <g ref={facesRef}>
        {e.faces.map((f) => {
          const flagged = partStatus(status, workstationIds, f)
          const box = scene.boxes.find((b) => b.id === f.id)
          const symbol = box ? elevationSymbolFor(box, frame, f.w, box.workstationId ? legsOf.get(box.workstationId) : undefined) : null
          return (
            <g key={f.id} className={`el-face el-${f.role}${flagged ? ` flagged-${flagged}` : ''}`} style={tintStyle(box?.color)}>
              <rect x={f.u} y={svgY(f.z + f.h)} width={f.w} height={f.h} />
              {symbol && <FaceDetail name={symbol.name} flip={symbol.flip} x={f.u} y={svgY(f.z + f.h)} w={f.w} h={f.h} />}
              {labelFits(f.label, f.w, f.h) && (
                <text x={f.u + f.w / 2} y={svgY(f.z + f.h / 2)} className="el-label">
                  {f.label}
                </text>
              )}
            </g>
          )
        })}
      </g>
      <line x1={-8} y1={H} x2={e.length + 8} y2={H} className="el-floor" />
      {dims.map((l, i) => (
        <Dimension key={i} line={l} units={units} />
      ))}
    </svg>
  )
}
