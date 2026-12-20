import { isRectangle, MIN_WALL, roomWalls } from '../domain/walls'
import type { Action, EditorState } from '../state/actions'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'

interface RoomFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function RoomForm({ state, dispatch }: RoomFormProps) {
  const { room } = state.layout
  const { units } = state
  const [across, down] = roomWalls(room)
  return (
    <section className="panel-section" aria-labelledby="room-heading">
      <h2 id="room-heading">Room</h2>
      <button
        type="button"
        className="quiet outlined"
        aria-pressed={state.editingRoom}
        onClick={() => dispatch({ type: 'setEditingRoom', on: !state.editingRoom })}
      >
        Edit room shape
      </button>
      <div className="field-row">
        {isRectangle(room) && across && down && (
          <>
            <LengthInput label="Width" valueCm={across.length} units={units} min={MIN_WALL} onChange={(length) => dispatch({ type: 'setWallLength', wall: across.id, length })} />
            <LengthInput label="Depth" valueCm={down.length} units={units} min={MIN_WALL} onChange={(length) => dispatch({ type: 'setWallLength', wall: down.id, length })} />
          </>
        )}
        <LengthInput label="Ceiling" valueCm={room.height} units={units} min={1} onChange={(height) => dispatch({ type: 'updateRoom', patch: { height } })} />
      </div>
      <div className="field-row">
        <SelectField
          label="Units"
          value={units}
          options={[
            { value: 'cm', label: 'Centimetres' },
            { value: 'in', label: 'Inches' },
          ]}
          onChange={(u) => dispatch({ type: 'setUnits', units: u })}
        />
        <SelectField
          label="Snap to grid"
          value={String(state.snap.grid) as '0' | '1' | '5'}
          options={[
            { value: '0', label: 'Off' },
            { value: '1', label: '1 cm' },
            { value: '5', label: '5 cm' },
          ]}
          onChange={(g) => dispatch({ type: 'setSnap', patch: { grid: Number(g) as 0 | 1 | 5 } })}
        />
      </div>
      <label className="check">
        <input type="checkbox" checked={state.snap.edges} onChange={(e) => dispatch({ type: 'setSnap', patch: { edges: e.currentTarget.checked } })} />
        Snap to walls and other items
      </label>
    </section>
  )
}
