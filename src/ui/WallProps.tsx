import { formatLength } from '../domain/units'
import { roomWalls } from '../domain/walls'
import type { Action, EditorState } from '../state/actions'
import { WallFields } from './RoomForm'

interface WallPropsProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function WallProps({ state, dispatch }: WallPropsProps) {
  const walls = roomWalls(state.layout.room)
  const i = walls.findIndex((w) => w.id === state.selectedWall)
  const wall = walls[i]
  if (!wall) {
    return null
  }
  const len = (cm: number): string => formatLength(cm, state.units)
  return (
    <section className="panel-section" aria-labelledby="selected-wall-heading">
      <h2 id="selected-wall-heading">Selected: {wall.name}</h2>
      <p>
        Starts at x {len(wall.start.x)}, y {len(wall.start.y)} and ends at x {len(wall.end.x)}, y {len(wall.end.y)}.
      </p>
      <WallFields
        key={wall.id}
        actions={false}
        layout={state.layout}
        wall={wall}
        prev={walls[(i - 1 + walls.length) % walls.length]!}
        canRemove={walls.length > 3}
        units={state.units}
        dispatch={dispatch}
      />
    </section>
  )
}
