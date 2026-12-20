import { useRef, type KeyboardEvent } from 'react'
import { leafEnd, sweepSceneDoor } from '../../domain/checks/doorSwing'
import type { CheckResult } from '../../domain/checks/types'
import type { Box2 } from '../../domain/geometry/box'
import { insetQuad, quadCentre, quadSize, type Quad } from '../../domain/geometry/shape'
import type { Rotation, Vec2 } from '../../domain/model'
import type { Scene, SceneBox, SceneDoor } from '../../domain/scene/types'
import { roomBounds } from '../../domain/walls'
import type { Action, EditorState } from '../../state/actions'
import { Dimension } from '../Dimension'
import { PLAN_MARGIN } from '../margins'
import { worstStatusById } from '../status'
import { dimensionLines } from './dimensions'
import { RotateKnob } from './RotateKnob'
import { useDrag, type DragPreview } from './useDrag'
import './PlanView.css'

const WALL = 10

interface PlanViewProps {
  scene: Scene
  checks: CheckResult[]
  state: EditorState
  dispatch: (action: Action) => void
  description: string
  ghost?: { scene: Scene; name: string }
  margin?: number
  size?: { width: string; height: string }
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

function arcPath(door: SceneDoor, fromDeg: number, toDeg: number): string {
  const a = leafEnd(door, fromDeg)
  const b = leafEnd(door, toDeg)
  const cross = door.closedDir.x * door.openDir.y - door.closedDir.y * door.openDir.x
  const sweep = cross > 0 ? 1 : 0
  return `M ${a.x} ${a.y} A ${door.width} ${door.width} 0 0 ${sweep} ${b.x} ${b.y}`
}

export function PlanView({ scene, checks, state, dispatch, description, ghost, margin = PLAN_MARGIN, size }: PlanViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const { w: roomW, d: roomD } = roomBounds(scene.room)
  const status = worstStatusById(checks)
  const isWorkstation = (id: string): boolean => scene.workstations.some((w) => w.id === id)
  const drag = useDrag(svgRef, scene.room, state.snap, (id, x, y) =>
    dispatch(isWorkstation(id) ? { type: 'moveWorkstation', id, x, y } : { type: 'moveItem', id, x, y }),
  )
  const othersThan = (id: string): Box2[] =>
    scene.boxes.filter((o) => o.sourceId !== id && o.role !== 'wall-item' && o.role !== 'chair').map((o) => o.box)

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
    const step = e.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[e.key]
    if (move && b.role !== 'wall-item') {
      e.preventDefault()
      dispatch({ type: 'nudgeItem', id: b.sourceId, dx: move[0], dy: move[1] })
    } else if ((e.key === 'r' || e.key === 'R') && b.role !== 'wall-item') {
      e.preventDefault()
      dispatch({ type: 'rotateItem', id: b.sourceId, step: e.shiftKey ? 15 : 90 })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      dispatch({ type: 'removeItem', id: b.sourceId })
    } else if (e.key === 'Escape') {
      dispatch({ type: 'select', id: null })
    }
  }

  const gridLines: number[] = []
  for (let v = 10; v < Math.max(roomW, roomD); v += 10) {
    gridLines.push(v)
  }
  const ordered = scene.boxes
    .filter((b) => b.workstationId === undefined)
    .sort((a, b) => Number(b.role === 'rug') - Number(a.role === 'rug'))
  const knob = knobTarget(scene, state.selectedId, drag.preview, dispatch)

  return (
    <svg
      ref={svgRef}
      className="plan"
      viewBox={`${-margin} ${-margin} ${roomW + margin * 2} ${roomD + margin * 2}`}
      style={size}
      role="group"
      aria-labelledby="plan-title"
      aria-describedby="plan-desc"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          dispatch({ type: 'select', id: null })
        }
      }}
    >
      <title id="plan-title">Plan view of the room, {roomW} by {roomD} cm</title>
      <desc id="plan-desc">{ghost ? `${description} Ghost: the ${ghost.name} layout.` : description}</desc>
      <defs>
        <pattern id="wall-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="4" className="hatch-line" />
        </pattern>
        <pattern id="rug-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="6" className="rug-line" />
        </pattern>
      </defs>

      <rect x={0} y={0} width={roomW} height={roomD} className="floor" />
      <g className="grid" aria-hidden="true">
        {gridLines.map((v) => (
          <g key={v} className={v % 50 === 0 ? 'grid-major' : undefined}>
            {v < roomW && <line x1={v} y1={0} x2={v} y2={roomD} />}
            {v < roomD && <line x1={0} y1={v} x2={roomW} y2={v} />}
          </g>
        ))}
      </g>

      <path
        className="wall"
        fillRule="evenodd"
        d={`M ${-WALL} ${-WALL} H ${roomW + WALL} V ${roomD + WALL} H ${-WALL} Z M 0 0 V ${roomD} H ${roomW} V 0 Z`}
      />

      {scene.windows.map((w) => {
        const minX = Math.min(w.from.x, w.to.x)
        const minY = Math.min(w.from.y, w.to.y)
        const horizontal = w.from.y === w.to.y
        const box = horizontal
          ? { x: minX, y: minY === 0 ? -WALL : minY, w: Math.abs(w.to.x - w.from.x), h: WALL }
          : { x: minX === 0 ? -WALL : minX, y: minY, w: WALL, h: Math.abs(w.to.y - w.from.y) }
        return (
          <g key={w.id} className="window">
            <rect x={box.x} y={box.y} width={box.w} height={box.h} className="opening-cut" />
            {horizontal ? (
              <>
                <line x1={box.x} y1={box.y + 3.5} x2={box.x + box.w} y2={box.y + 3.5} />
                <line x1={box.x} y1={box.y + 6.5} x2={box.x + box.w} y2={box.y + 6.5} />
              </>
            ) : (
              <>
                <line x1={box.x + 3.5} y1={box.y} x2={box.x + 3.5} y2={box.y + box.h} />
                <line x1={box.x + 6.5} y1={box.y} x2={box.x + 6.5} y2={box.y + box.h} />
              </>
            )}
          </g>
        )
      })}

      {[...scene.doors.map((d) => ({ id: d.id, a: d.hinge, b: leafEnd(d, 0) })), ...scene.passages.map((p) => ({ id: p.id, a: p.from, b: p.to }))].map(
        ({ id, a, b }) => {
          const x = Math.min(a.x, b.x)
          const y = Math.min(a.y, b.y)
          const horizontal = a.y === b.y
          return (
            <rect
              key={id}
              className="opening-cut"
              x={horizontal ? x : x === 0 ? -WALL : x}
              y={horizontal ? (y === 0 ? -WALL : y) : y}
              width={horizontal ? Math.abs(b.x - a.x) : WALL}
              height={horizontal ? WALL : Math.abs(b.y - a.y)}
            />
          )
        },
      )}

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

      {ghost && (
        <g className="ghost" aria-hidden="true">
          <rect x={0} y={0} width={roomBounds(ghost.scene.room).w} height={roomBounds(ghost.scene.room).d} className="ghost-room" />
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
              dispatch({ type: 'select', id: b.sourceId })
              if (b.role !== 'wall-item') {
                drag.begin(e, b.sourceId, box, others)
              }
            }}
            onPointerMove={drag.move}
            onPointerUp={drag.end}
            onPointerCancel={drag.end}
          >
            <rect {...bodyOf(shape, b.angle, box)} className="item-body" />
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
                .map((p) => (
                  <rect
                    key={p.id}
                    {...bodyOf(p.shape, p.angle, p.box)}
                    rx={p.role === 'chair' ? 6 : 0}
                    className={`ws-part ws-${p.role}${layer(p) === 0 ? ' ws-under' : ''}`}
                  />
                ))}
            </g>
            <text x={frame.x + frame.w / 2} y={frame.y + frame.d / 2} className="item-label" style={{ fontSize: 6 }}>
              {ws.label}
            </text>
            {flagged === 'fail' && <path d={cloudPath(outline)} className="redline" />}
            {flagged === 'warn' && <rect {...bodyOf(outline, ws.rotation, frame, 4)} className="warnline" />}
          </g>
        )
      })}

      {dimensionLines(scene, state.selectedId).map((l, i) => (
        <Dimension key={i} line={l} units={state.units} />
      ))}

      {knob && <RotateKnob {...knob} />}
    </svg>
  )
}
