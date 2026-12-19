import { useRef, type KeyboardEvent } from 'react'
import { leafEnd, sweepSceneDoor } from '../../domain/checks/doorSwing'
import type { CheckResult, CheckStatus } from '../../domain/checks/types'
import type { Box2 } from '../../domain/geometry/box'
import type { Vec2 } from '../../domain/model'
import type { Scene, SceneBox, SceneDoor } from '../../domain/scene/types'
import { formatLength } from '../../domain/units'
import type { Action, EditorState } from '../../state/actions'
import { dimensionLines, type DimLine } from './dimensions'
import { useDrag } from './useDrag'
import './PlanView.css'

const WALL = 10
const MARGIN = 46

interface PlanViewProps {
  scene: Scene
  checks: CheckResult[]
  state: EditorState
  dispatch: (action: Action) => void
  description: string
}

function worstStatusById(checks: CheckResult[]): Map<string, CheckStatus> {
  const map = new Map<string, CheckStatus>()
  for (const c of checks) {
    if (c.status === 'pass') {
      continue
    }
    for (const id of c.involves) {
      if (map.get(id) !== 'fail') {
        map.set(id, c.status)
      }
    }
  }
  return map
}

function cloudPath(b: Box2, pad = 5, bump = 9): string {
  const x0 = b.x - pad
  const y0 = b.y - pad
  const x1 = b.x + b.w + pad
  const y1 = b.y + b.d + pad
  const corners: Vec2[] = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  let d = `M ${x0} ${y0}`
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

function Dimension({ line, units }: { line: DimLine; units: EditorState['units'] }) {
  const dx = line.to.x - line.from.x
  const dy = line.to.y - line.from.y
  const len = Math.hypot(dx, dy)
  const nx = dy / len
  const ny = -dx / len
  const a = { x: line.from.x + nx * line.offset, y: line.from.y + ny * line.offset }
  const b = { x: line.to.x + nx * line.offset, y: line.to.y + ny * line.offset }
  const mid = { x: (a.x + b.x) / 2 + nx * 4, y: (a.y + b.y) / 2 + ny * 4 }
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  const upright = angle > 90 || angle < -90 ? angle + 180 : angle
  const tick = (p: Vec2) => `M ${p.x - 2.5} ${p.y + 2.5} L ${p.x + 2.5} ${p.y - 2.5}`
  return (
    <g className="dim">
      {line.offset > 0 && (
        <>
          <line x1={line.from.x} y1={line.from.y} x2={a.x + nx * 3} y2={a.y + ny * 3} className="dim-ext" />
          <line x1={line.to.x} y1={line.to.y} x2={b.x + nx * 3} y2={b.y + ny * 3} className="dim-ext" />
        </>
      )}
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <path d={`${tick(a)} ${tick(b)}`} className="dim-tick" />
      <text x={mid.x} y={mid.y} transform={`rotate(${upright} ${mid.x} ${mid.y})`} className="dim-label">
        {formatLength(line.label, units, units === 'in' ? 1 : 0)}
      </text>
    </g>
  )
}

export function PlanView({ scene, checks, state, dispatch, description }: PlanViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const { room } = scene
  const status = worstStatusById(checks)
  const isWorkstation = (id: string): boolean => scene.workstations.some((w) => w.id === id)
  const drag = useDrag(svgRef, room, state.snap, (id, x, y) =>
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
      dispatch({ type: 'rotateWorkstation', id })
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
      dispatch({ type: 'rotateItem', id: b.sourceId })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      dispatch({ type: 'removeItem', id: b.sourceId })
    } else if (e.key === 'Escape') {
      dispatch({ type: 'select', id: null })
    }
  }

  const gridLines: number[] = []
  for (let v = 10; v < Math.max(room.width, room.depth); v += 10) {
    gridLines.push(v)
  }
  const ordered = scene.boxes
    .filter((b) => b.workstationId === undefined)
    .sort((a, b) => Number(b.role === 'rug') - Number(a.role === 'rug'))

  return (
    <svg
      ref={svgRef}
      className="plan"
      viewBox={`${-MARGIN} ${-MARGIN} ${room.width + MARGIN * 2} ${room.depth + MARGIN * 2}`}
      role="group"
      aria-labelledby="plan-title"
      aria-describedby="plan-desc"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          dispatch({ type: 'select', id: null })
        }
      }}
    >
      <title id="plan-title">Plan view of the room, {room.width} by {room.depth} cm</title>
      <desc id="plan-desc">{description}</desc>
      <defs>
        <pattern id="wall-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="4" className="hatch-line" />
        </pattern>
        <pattern id="rug-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="6" className="rug-line" />
        </pattern>
      </defs>

      <rect x={0} y={0} width={room.width} height={room.depth} className="floor" />
      <g className="grid" aria-hidden="true">
        {gridLines.map((v) => (
          <g key={v} className={v % 50 === 0 ? 'grid-major' : undefined}>
            {v < room.width && <line x1={v} y1={0} x2={v} y2={room.depth} />}
            {v < room.depth && <line x1={0} y1={v} x2={room.width} y2={v} />}
          </g>
        ))}
      </g>

      <path
        className="wall"
        fillRule="evenodd"
        d={`M ${-WALL} ${-WALL} H ${room.width + WALL} V ${room.depth + WALL} H ${-WALL} Z M 0 0 V ${room.depth} H ${room.width} V 0 Z`}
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

      {ordered.map((b) => {
        const box = boxFor(b)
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
            aria-label={`${b.label}, ${Math.round(box.w)} by ${Math.round(box.d)} cm, at ${Math.round(box.x)}, ${Math.round(box.y)}`}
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
            <rect x={box.x} y={box.y} width={box.w} height={box.d} className="item-body" />
            {b.role !== 'wall-item' && (
              <text x={box.x + box.w / 2} y={box.y + box.d / 2} className="item-label" style={{ fontSize: size }}>
                {b.label}
              </text>
            )}
            {flagged === 'fail' && <path d={cloudPath(box)} className="redline" />}
            {flagged === 'warn' && (
              <rect x={box.x - 4} y={box.y - 4} width={box.w + 8} height={box.d + 8} className="warnline" />
            )}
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
        return (
          <g
            key={ws.id}
            className={`workstation${selected ? ' selected' : ''}`}
            tabIndex={0}
            role="button"
            aria-pressed={selected}
            aria-label={`${ws.label}, ${Math.round(fp.w)} by ${Math.round(fp.d)} cm, at ${Math.round(at.x)}, ${Math.round(at.y)}`}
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
                    x={p.box.x}
                    y={p.box.y}
                    width={p.box.w}
                    height={p.box.d}
                    rx={p.role === 'chair' ? 6 : 0}
                    className={`ws-part ws-${p.role}${layer(p) === 0 ? ' ws-under' : ''}`}
                  />
                ))}
            </g>
            <text x={frame.x + frame.w / 2} y={frame.y + frame.d / 2} className="item-label" style={{ fontSize: 6 }}>
              {ws.label}
            </text>
            {flagged === 'fail' && <path d={cloudPath(frame)} className="redline" />}
            {flagged === 'warn' && <rect x={frame.x - 4} y={frame.y - 4} width={frame.w + 8} height={frame.d + 8} className="warnline" />}
          </g>
        )
      })}

      {dimensionLines(scene, state.selectedId).map((l, i) => (
        <Dimension key={i} line={l} units={state.units} />
      ))}
    </svg>
  )
}
