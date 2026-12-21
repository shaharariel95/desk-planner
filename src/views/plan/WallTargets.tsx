import { offsetPolygon, roomPolygon } from '../../domain/geometry/polygon'
import type { Vec2, Wall } from '../../domain/model'
import type { Scene } from '../../domain/scene/types'
import { formatLength } from '../../domain/units'
import { roomWalls } from '../../domain/walls'
import type { Action, EditorState } from '../../state/actions'
import { arrowAlong } from './arrows'
import { useGestureDrag } from './useGestureDrag'

interface WallTargetsProps {
  scene: Scene
  state: EditorState
  dispatch: (action: Action) => void
  thickness: number
}

const at = (p: Vec2): string => `${Math.round(p.x)}, ${Math.round(p.y)}`

/** A band over each wall's drawn thickness, for picking the wall. */
export function WallTargets({ scene, state, dispatch, thickness }: WallTargetsProps) {
  const floor = roomPolygon(scene.room)
  const outer = offsetPolygon(floor, thickness)
  const n = floor.length
  const move = useGestureDrag<{ wall: Wall; start: Vec2; inward: Vec2 }>({
    onMove: (s, delta, gesture) => {
      const by = Math.round(delta.x * s.inward.x + delta.y * s.inward.y)
      dispatch({ type: 'moveWall', wall: s.wall, through: { x: s.start.x + s.inward.x * by, y: s.start.y + s.inward.y * by }, gesture })
    },
    onCancel: (_s, gesture) => dispatch({ type: 'cancelGesture', gesture }),
  })
  return (
    <g className={`wall-targets${state.editingRoom ? ' movable' : ''}`}>
      {roomWalls(scene.room).map((w, i) => {
        const band = [floor[i]!, floor[(i + 1) % n]!, outer[(i + 1) % n]!, outer[i]!]
        const selected = state.selectedWall === w.id
        return (
          <polygon
            key={w.id}
            data-wall={w.id}
            points={band.map((p) => `${p.x},${p.y}`).join(' ')}
            className={`wall-target${selected ? ' selected' : ''}`}
            tabIndex={0}
            role="button"
            aria-pressed={selected}
            aria-label={`${w.name}, ${formatLength(w.length, state.units)}, from ${at(w.start)} to ${at(w.end)}`}
            onFocus={() => dispatch({ type: 'selectWall', wall: w.id })}
            onPointerDown={(e) => {
              e.stopPropagation()
              dispatch({ type: 'selectWall', wall: w.id })
              if (state.editingRoom) {
                move.begin(e, { wall: w.id, start: w.start, inward: w.inward })
              }
            }}
            onPointerMove={move.move}
            onPointerUp={move.end}
            onPointerCancel={move.end}
            onKeyDown={(e) => {
              const sign = state.editingRoom ? arrowAlong(e.key, w.inward) : 0
              if (sign !== 0) {
                e.preventDefault()
                const by = sign * (e.shiftKey ? 10 : 1)
                dispatch({ type: 'moveWall', wall: w.id, through: { x: w.start.x + w.inward.x * by, y: w.start.y + w.inward.y * by } })
              } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                dispatch({ type: 'selectWall', wall: w.id })
              } else if (e.key === 'Escape') {
                dispatch({ type: 'select', id: null })
              }
            }}
          />
        )
      })}
    </g>
  )
}
