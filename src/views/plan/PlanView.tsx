import { Fragment, useId, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { cableRuns } from '../../domain/checks/cable'
import { leafEnd, sweepSceneDoor } from '../../domain/checks/doorSwing'
import type { CheckResult } from '../../domain/checks/types'
import type { Box2 } from '../../domain/geometry/box'
import { offsetPolygon, roomPolygon } from '../../domain/geometry/polygon'
import { insetQuad, quadCentre, quadSize, type Quad } from '../../domain/geometry/shape'
import type { Rotation, Vec2, Wall } from '../../domain/model'
import { mountOf } from '../../domain/roomEdit'
import type { Scene, SceneBox, SceneDoor } from '../../domain/scene/types'
import { formatLength } from '../../domain/units'
import { isRectangle, roomBounds, wallFrame, wallRefOf } from '../../domain/walls'
import type { Action, EditorState } from '../../state/actions'
import { KIND_LABEL } from '../../ui/openingKinds'
import { neighbourRef } from '../../ui/wallOptions'
import { arrowAlong } from './arrows'
import { Dimension } from '../Dimension'
import { PLAN_MARGIN } from '../margins'
import { worstStatusById } from '../status'
import { dimensionLines } from './dimensions'
import { CornerHandles } from './CornerHandles'
import { DETAIL_MIN_PX_PER_CM, ItemDetail } from './ItemDetail'
import { RotateKnob } from './RotateKnob'
import { tintStyle } from '../tint'
import { symbolFor } from './symbolFor'
import { useDrag, type DragPreview } from './useDrag'
import { useGestureDrag } from './useGestureDrag'
import { useScreenScale } from './useScreenScale'
import { WallTargets } from './WallTargets'
import './PlanView.css'

const WALL = 10
/** How far each patio pane runs past the centre, behind the other. */
const PANE_OVERLAP = 5

interface PlanViewProps {
  scene: Scene
  checks: CheckResult[]
  state: EditorState
  dispatch: (action: Action) => void
  description: string
  ghost?: { scene: Scene; name: string }
  margin?: number
  size?: { width: string; height: string }
  /** 'always' draws item symbols however small the plan is on screen (print). */
  detail?: 'auto' | 'always'
}

interface Body {
  x: number
  y: number
  width: number
  height: number
  transform?: string
}

/** A shape as a rect of its true size turned about its centre; at right angles, its straight box. */
function bodyOf(shape: Quad, angle: number, box: Box2, grow = 0): Body {
  if (angle % 90 === 0) {
    return { x: box.x - grow, y: box.y - grow, width: box.w + 2 * grow, height: box.d + 2 * grow }
  }
  const { w, d } = quadSize(shape)
  const c = quadCentre(shape)
  return { x: c.x - w / 2 - grow, y: c.y - d / 2 - grow, width: w + 2 * grow, height: d + 2 * grow, transform: `rotate(${angle} ${c.x} ${c.y})` }
}

function shifted(q: Quad, dx: number, dy: number): Quad {
  return q.map((p) => ({ x: p.x + dx, y: p.y + dy })) as unknown as Quad
}

function sizeLabel(label: string, shape: Quad, angle: number, at: Vec2): string {
  const { w, d } = quadSize(shape)
  const turned = angle === 0 ? '' : `, turned ${angle}°`
  return `${label}, ${Math.round(w)} by ${Math.round(d)} cm${turned}, at ${Math.round(at.x)}, ${Math.round(at.y)}`
}

interface KnobTarget {
  shape: Quad
  angle: Rotation
  onTurn: (rotation: Rotation, gesture: string) => void
}

/** The selected floor item or workstation, where it is being dragged to if it is. */
function knobTarget(scene: Scene, id: string | null, preview: DragPreview | null, dispatch: (action: Action) => void): KnobTarget | null {
  const follow = (shape: Quad, box: Box2): Quad =>
    preview && preview.id === id ? shifted(shape, preview.x - box.x, preview.y - box.y) : shape
  const ws = scene.workstations.find((w) => w.id === id)
  if (ws) {
    const onTurn = (rotation: Rotation, gesture: string): void => dispatch({ type: 'turnWorkstation', id: ws.id, rotation, gesture })
    return { shape: follow(ws.shape, ws.footprint), angle: ws.rotation, onTurn }
  }
  const b = scene.boxes.find((x) => x.sourceId === id && x.workstationId === undefined)
  if (!b || b.role === 'wall-item' || b.role === 'wall-feature') {
    return null
  }
  const onTurn = (rotation: Rotation, gesture: string): void => dispatch({ type: 'turnItem', id: b.sourceId, rotation, gesture })
  return { shape: follow(b.shape, b.box), angle: b.angle, onTurn }
}

function cloudPath(shape: Quad, pad = 5, bump = 9): string {
  const corners = insetQuad(shape, -pad)
  let d = `M ${corners[0].x} ${corners[0].y}`
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % 4] as Vec2
    const len = Math.hypot(to.x - from.x, to.y - from.y)
    const n = Math.max(1, Math.round(len / bump))
    const r = len / n / 2
    for (let k = 1; k <= n; k++) {
      const px = from.x + ((to.x - from.x) * k) / n
      const py = from.y + ((to.y - from.y) * k) / n
      d += ` A ${r} ${r} 0 0 1 ${px} ${py}`
    }
  })
  return d
}

const GRID_STEP = 10

/** Grid line positions strictly between `from` and `to`, on multiples of the grid step. */
function gridSteps(from: number, to: number): number[] {
  const steps: number[] = []
  for (let v = Math.floor(from / GRID_STEP) * GRID_STEP + GRID_STEP; v < to; v += GRID_STEP) {
    steps.push(v)
  }
  return steps
}

function pointsOf(ps: readonly Vec2[]): string {
  return ps.map((p) => `${p.x},${p.y}`).join(' ')
}

function pathOf(ps: readonly Vec2[]): string {
  return `M ${ps.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`
}

/** A cut through the wall between two points on it, drawn in the wall's own frame (wall thickness above y = start.y). */
function wallCut(scene: Scene, wall: Wall, a: Vec2, b: Vec2): { transform: string; x: number; y: number; width: number } {
  const { start, dir } = wallFrame(scene.room, wall)
  const along = (p: Vec2): number => (p.x - start.x) * dir.x + (p.y - start.y) * dir.y
  const u0 = Math.min(along(a), along(b))
  const degrees = Math.round(((Math.atan2(dir.y, dir.x) * 180) / Math.PI) * 1e6) / 1e6 + 0
  return { transform: `rotate(${degrees} ${start.x} ${start.y})`, x: start.x + u0, y: start.y - WALL, width: Math.abs(along(b) - along(a)) }
}

function arcPath(door: SceneDoor, fromDeg: number, toDeg: number): string {
  const a = leafEnd(door, fromDeg)
  const b = leafEnd(door, toDeg)
  const cross = door.closedDir.x * door.openDir.y - door.closedDir.y * door.openDir.x
  const sweep = cross > 0 ? 1 : 0
  return `M ${a.x} ${a.y} A ${door.width} ${door.width} 0 0 ${sweep} ${b.x} ${b.y}`
}

export function PlanView({ scene, checks, state, dispatch, description, ghost, margin = PLAN_MARGIN, size, detail = 'auto' }: PlanViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const gridRef = useRef<SVGGElement | null>(null)
  const pxPerCm = useScreenScale(gridRef)
  const fine = detail === 'always' || pxPerCm >= DETAIL_MIN_PX_PER_CM
  const clipId = `floor-clip-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const bounds = roomBounds(scene.room)
  const status = worstStatusById(checks)
  const isWorkstation = (id: string): boolean => scene.workstations.some((w) => w.id === id)
  const drag = useDrag(svgRef, scene.room, state.snap, (id, x, y) =>
    dispatch(isWorkstation(id) ? { type: 'moveWorkstation', id, x, y } : { type: 'moveItem', id, x, y }),
  )
  const othersThan = (id: string): Box2[] =>
    scene.boxes.filter((o) => o.sourceId !== id && o.role !== 'wall-item' && o.role !== 'chair').map((o) => o.box)

  const slide = useGestureDrag<{ id: string; offset: number; dir: Vec2 }>({
    onMove: (s, delta, gesture) =>
      dispatch({ type: 'slideMount', id: s.id, offset: Math.round(s.offset + delta.x * s.dir.x + delta.y * s.dir.y), gesture }),
    onCancel: (_s, gesture) => dispatch({ type: 'cancelGesture', gesture }),
  })
  const beginSlide = (e: PointerEvent<Element>, id: string): void => {
    const m = mountOf(state.layout, id)
    dispatch({ type: 'select', id })
    if (m) {
      slide.begin(e, { id, offset: m.offset, dir: wallFrame(state.layout.room, m.wall).dir })
    }
  }
  /** Arrow keys slide a mount along its wall; true when the key was used. */
  const slideKey = (e: KeyboardEvent, id: string): boolean => {
    const m = mountOf(state.layout, id)
    const sign = m ? arrowAlong(e.key, wallFrame(state.layout.room, m.wall).dir) : 0
    if (!m || sign === 0) {
      return false
    }
    e.preventDefault()
    dispatch({ type: 'slideMount', id, offset: m.offset + sign * (e.shiftKey ? 10 : 1) })
    return true
  }
  const isMounted = (b: SceneBox): boolean => b.role === 'wall-item' || b.role === 'wall-feature'

  const onWorkstationKey = (e: KeyboardEvent, id: string): void => {
    const step = e.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[e.key]
    if (move) {
      e.preventDefault()
      dispatch({ type: 'nudgeWorkstation', id, dx: move[0], dy: move[1] })
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault()
      dispatch({ type: 'rotateWorkstation', id, step: e.shiftKey ? 15 : 90 })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      dispatch({ type: 'removeWorkstation', id })
    } else if (e.key === 'Escape') {
      dispatch({ type: 'select', id: null })
    }
  }

  const boxFor = (b: SceneBox): Box2 => {
    if (drag.preview && drag.preview.id === b.sourceId) {
      return { ...b.box, x: drag.preview.x, y: drag.preview.y }
    }
    return b.box
  }

  const onItemKey = (e: KeyboardEvent, b: SceneBox): void => {
    if (isMounted(b) && slideKey(e, b.sourceId)) {
      return
    }
    const step = e.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[e.key]
    if (move && !isMounted(b)) {
      e.preventDefault()
      dispatch({ type: 'nudgeItem', id: b.sourceId, dx: move[0], dy: move[1] })
    } else if ((e.key === 'r' || e.key === 'R') && !isMounted(b)) {
      e.preventDefault()
      dispatch({ type: 'rotateItem', id: b.sourceId, step: e.shiftKey ? 15 : 90 })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      dispatch({ type: 'removeItem', id: b.sourceId })
    } else if (e.key === 'Escape') {
      dispatch({ type: 'select', id: null })
    }
  }

  const floor = roomPolygon(scene.room)
  const outer = offsetPolygon(floor, WALL)
  const gridXs = gridSteps(bounds.x, bounds.x + bounds.w)
  const gridYs = gridSteps(bounds.y, bounds.y + bounds.d)
  const wallCount = scene.room.corners.length
  const ordered = scene.boxes
    .filter((b) => b.workstationId === undefined)
    .sort((a, b) => Number(b.role === 'rug') - Number(a.role === 'rug'))
  const knob = knobTarget(scene, state.selectedId, drag.preview, dispatch)

  return (
    <svg
      ref={svgRef}
      className="plan"
      viewBox={`${bounds.x - margin} ${bounds.y - margin} ${bounds.w + margin * 2} ${bounds.d + margin * 2}`}
      style={size}
      data-detail={fine ? 'fine' : 'coarse'}
      role="group"
      aria-labelledby="plan-title"
      aria-describedby="plan-desc"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          dispatch({ type: 'select', id: null })
        }
      }}
    >
      <title id="plan-title">
        {isRectangle(scene.room)
          ? `Plan view of the room, ${bounds.w} by ${bounds.d} cm`
          : `Plan view of the room, ${wallCount} walls, ${bounds.w} by ${bounds.d} cm overall`}
      </title>
      <desc id="plan-desc">{ghost ? `${description} Ghost: the ${ghost.name} layout.` : description}</desc>
      <defs>
        <pattern id="wall-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="4" className="hatch-line" />
        </pattern>
        <pattern id="rug-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="6" className="rug-line" />
        </pattern>
        <clipPath id={clipId}>
          <polygon points={pointsOf(floor)} />
        </clipPath>
      </defs>

      <polygon points={pointsOf(floor)} className="floor" style={tintStyle(scene.room.floorColor)} />
      <g ref={gridRef} className="grid" aria-hidden="true" clipPath={`url(#${clipId})`}>
        {gridXs.map((v) => (
          <g key={`x${v}`} className={v % 50 === 0 ? 'grid-major' : undefined}>
            <line x1={v} y1={bounds.y} x2={v} y2={bounds.y + bounds.d} />
          </g>
        ))}
        {gridYs.map((v) => (
          <g key={`y${v}`} className={v % 50 === 0 ? 'grid-major' : undefined}>
            <line x1={bounds.x} y1={v} x2={bounds.x + bounds.w} y2={v} />
          </g>
        ))}
      </g>

      <path className="wall" fillRule="evenodd" d={`${pathOf(outer)} ${pathOf(floor)}`} />
      <WallTargets scene={scene} state={state} dispatch={dispatch} thickness={WALL} />

      {scene.windows.map((w) => {
        const cut = wallCut(scene, w.wall, w.from, w.to)
        return (
          <g key={w.id} className="window" transform={cut.transform}>
            <rect x={cut.x} y={cut.y} width={cut.width} height={WALL} className="opening-cut" />
            <line x1={cut.x} y1={cut.y + 3.5} x2={cut.x + cut.width} y2={cut.y + 3.5} />
            <line x1={cut.x} y1={cut.y + 6.5} x2={cut.x + cut.width} y2={cut.y + 6.5} />
          </g>
        )
      })}

      {scene.patios.map((p) => {
        const cut = wallCut(scene, p.wall, p.from, p.to)
        const clear = wallCut(scene, p.wall, p.clearFrom, p.clearTo)
        const fixedX = clear.x === cut.x ? cut.x + clear.width : cut.x
        const overlap = (x: number): [number, number] => (x === cut.x ? [x, x + cut.width / 2 + PANE_OVERLAP] : [x - PANE_OVERLAP, x + cut.width / 2])
        const [s0, s1] = overlap(clear.x)
        const [f0, f1] = overlap(fixedX)
        return (
          <g key={p.id} className="patio" transform={cut.transform}>
            <rect x={cut.x} y={cut.y} width={cut.width} height={WALL} className="opening-cut" />
            <line x1={f0} y1={cut.y + 3.5} x2={f1} y2={cut.y + 3.5} />
            <line x1={s0} y1={cut.y + 6.5} x2={s1} y2={cut.y + 6.5} />
          </g>
        )
      })}

      {[
        ...scene.doors.map((d) => ({ id: d.id, wall: d.wall, a: d.hinge, b: leafEnd(d, 0) })),
        ...scene.passages.map((p) => ({ id: p.id, wall: p.wall, a: p.from, b: p.to })),
      ].map(({ id, wall, a, b }) => {
        const cut = wallCut(scene, wall, a, b)
        return <rect key={id} className="opening-cut" transform={cut.transform} x={cut.x} y={cut.y} width={cut.width} height={WALL} />
      })}

      {scene.doors.map((door) => {
        const sweep = sweepSceneDoor(scene, door)
        const tip = leafEnd(door, sweep.maxAngle)
        const flagged = status.get(door.id)
        return (
          <g key={door.id} className={`door ${flagged ?? ''}`}>
            {sweep.maxAngle > 0 && <path d={arcPath(door, 0, sweep.maxAngle)} className="door-arc" />}
            {sweep.maxAngle < 90 && <path d={arcPath(door, sweep.maxAngle, 90)} className="door-arc-blocked" />}
            <line x1={door.hinge.x} y1={door.hinge.y} x2={tip.x} y2={tip.y} className="door-leaf" />
            {sweep.contact && <circle cx={sweep.contact.x} cy={sweep.contact.y} r={2.2} className="contact" />}
          </g>
        )
      })}

      {[
        ...scene.doors.map((d) => ({ id: d.id, wall: d.wall, a: d.hinge, b: leafEnd(d, 0) })),
        ...[...scene.windows, ...scene.passages, ...scene.patios].map((s) => ({ id: s.id, wall: s.wall, a: s.from, b: s.to })),
      ].map((s) => {
        const o = state.layout.openings.find((x) => x.id === s.id)
        if (!o) {
          return null
        }
        const cut = wallCut(scene, s.wall, s.a, s.b)
        const selected = state.selectedId === o.id
        const room = state.layout.room
        const where = `${formatLength(o.offset, state.units)} from the corner with ${neighbourRef(room, o.wall, 'start')}`
        return (
          <rect
            key={`target-${o.id}`}
            className={`mount-target${selected ? ' selected' : ''}`}
            transform={cut.transform}
            x={cut.x}
            y={cut.y}
            width={cut.width}
            height={WALL}
            tabIndex={0}
            role="button"
            aria-pressed={selected}
            aria-label={`${KIND_LABEL[o.kind]} on ${wallRefOf(room, o.wall)}, ${formatLength(o.width, state.units)} wide, ${where}`}
            onFocus={() => dispatch({ type: 'select', id: o.id })}
            onKeyDown={(e) => {
              if (slideKey(e, o.id)) {
                return
              }
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                dispatch({ type: 'select', id: o.id })
              } else if (e.key === 'Escape') {
                dispatch({ type: 'select', id: null })
              }
            }}
            onPointerDown={(e) => beginSlide(e, o.id)}
            onPointerMove={slide.move}
            onPointerUp={slide.end}
            onPointerCancel={slide.end}
          />
        )
      })}

      {ghost && (
        <g className="ghost" aria-hidden="true">
          <polygon points={pointsOf(roomPolygon(ghost.scene.room))} className="ghost-room" />
          {ghost.scene.boxes.map((b) => (
            <rect key={b.id} {...bodyOf(b.shape, b.angle, b.box)} />
          ))}
        </g>
      )}

      {ordered.map((b) => {
        const box = boxFor(b)
        const shape = shifted(b.shape, box.x - b.box.x, box.y - b.box.y)
        const flagged = status.get(b.sourceId)
        const selected = state.selectedId === b.sourceId
        const others = othersThan(b.sourceId)
        const size = Math.max(3.5, Math.min(7, box.w / 7, box.d / 2.2))
        const symbol = symbolFor(b)
        return (
          <g
            key={b.id}
            className={`item item-${b.role}${selected ? ' selected' : ''}`}
            tabIndex={0}
            role="button"
            aria-pressed={selected}
            aria-label={sizeLabel(b.label, shape, b.wall ? 0 : b.angle, box)}
            onFocus={() => dispatch({ type: 'select', id: b.sourceId })}
            onKeyDown={(e) => onItemKey(e, b)}
            onPointerDown={(e) => {
              if (isMounted(b)) {
                beginSlide(e, b.sourceId)
                return
              }
              dispatch({ type: 'select', id: b.sourceId })
              drag.begin(e, b.sourceId, box, others)
            }}
            onPointerMove={isMounted(b) ? slide.move : drag.move}
            onPointerUp={isMounted(b) ? slide.end : drag.end}
            onPointerCancel={isMounted(b) ? slide.end : drag.end}
          >
            <rect {...bodyOf(shape, b.angle, box)} rx={b.kind === 'round-table' ? '50%' : undefined} className="item-body" style={tintStyle(b.color)} />
            {symbol && <ItemDetail name={symbol} shape={shape} angle={b.angle} />}
            {b.role !== 'wall-item' && (
              <text x={box.x + box.w / 2} y={box.y + box.d / 2} className="item-label" style={{ fontSize: size }}>
                {b.label}
              </text>
            )}
            {flagged === 'fail' && <path d={cloudPath(shape)} className="redline" />}
            {flagged === 'warn' && <rect {...bodyOf(shape, b.angle, box, 4)} className="warnline" />}
          </g>
        )
      })}

      {scene.workstations.map((ws) => {
        const fp = ws.footprint
        const at = drag.preview && drag.preview.id === ws.id ? drag.preview : fp
        const dx = at.x - fp.x
        const dy = at.y - fp.y
        const flagged = status.get(ws.id)
        const selected = state.selectedId === ws.id
        const parts = scene.boxes.filter((b) => b.workstationId === ws.id)
        const underside = ws.desk.topZ - ws.desk.thickness
        const layer = (b: SceneBox): number => {
          if (b.role === 'desk-top') {
            return 1
          }
          return b.role !== 'chair' && b.box.z + b.box.h <= underside ? 0 : 2
        }
        const frame: Box2 = { ...fp, x: at.x, y: at.y }
        const outline = shifted(ws.shape, dx, dy)
        return (
          <g
            key={ws.id}
            className={`workstation${selected ? ' selected' : ''}`}
            tabIndex={0}
            role="button"
            aria-pressed={selected}
            aria-label={sizeLabel(ws.label, ws.shape, ws.rotation, at)}
            onFocus={() => dispatch({ type: 'select', id: ws.id })}
            onKeyDown={(e) => onWorkstationKey(e, ws.id)}
            onPointerDown={(e) => {
              dispatch({ type: 'select', id: ws.id })
              drag.begin(e, ws.id, fp, othersThan(ws.id))
            }}
            onPointerMove={drag.move}
            onPointerUp={drag.end}
            onPointerCancel={drag.end}
          >
            <g transform={`translate(${dx} ${dy})`}>
              {[...parts]
                .sort((a, b) => layer(a) - layer(b))
                .map((p) => {
                  const symbol = symbolFor(p)
                  return (
                    <Fragment key={p.id}>
                      <rect
                        {...bodyOf(p.shape, p.angle, p.box)}
                        rx={p.role === 'chair' ? 6 : 0}
                        className={`ws-part ws-${p.role}${layer(p) === 0 ? ' ws-under' : ''}`}
                        style={tintStyle(p.color)}
                      />
                      {symbol && <ItemDetail name={symbol} shape={p.shape} angle={p.angle} />}
                    </Fragment>
                  )
                })}
            </g>
            <text x={frame.x + frame.w / 2} y={frame.y + frame.d / 2} className="item-label" style={{ fontSize: 6 }}>
              {ws.label}
            </text>
            {flagged === 'fail' && <path d={cloudPath(outline)} className="redline" />}
            {flagged === 'warn' && <rect {...bodyOf(outline, ws.rotation, frame, 4)} className="warnline" />}
          </g>
        )
      })}

      <g className="cables" aria-hidden="true">
        {cableRuns(scene).map((run) => (
          <line key={run.workstationId} className="cable" x1={run.from.x} y1={run.from.y} x2={run.to.x} y2={run.to.y} />
        ))}
      </g>

      {dimensionLines(scene, state.selectedId, {
        wall: state.selectedWall,
        mount: state.selectedId ? mountOf(state.layout, state.selectedId) : null,
      }).map((l, i) => (
        <Dimension key={i} line={l} units={state.units} />
      ))}

      {knob && !state.editingRoom && <RotateKnob {...knob} />}
      {state.editingRoom && <CornerHandles room={scene.room} dispatch={dispatch} />}
    </svg>
  )
}
