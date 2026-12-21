import { offsetPolygon, roomPolygon } from '../../domain/geometry/polygon'
import type { Vec2 } from '../../domain/model'
import type { Scene } from '../../domain/scene/types'
import { formatLength } from '../../domain/units'
import { roomWalls } from '../../domain/walls'
import type { Action, EditorState } from '../../state/actions'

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
  return (
    <g className="wall-targets">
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
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                dispatch({ type: 'select', id: null })
              }
            }}
          />
        )
      })}
    </g>
  )
}
