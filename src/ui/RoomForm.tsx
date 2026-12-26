import { useState } from 'react'
import type { Layout } from '../domain/model'
import { setCornerAngle, setWallLength } from '../domain/roomEdit'
import { formatLength, type Units } from '../domain/units'
import { isRectangle, MIN_WALL, roomWalls, wallRef, type WallInfo } from '../domain/walls'
import type { Action, EditorState } from '../state/actions'
import { AngleInput } from './AngleInput'
import { ColourField } from './ColourField'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'

const CROSSING = 'That would make the walls cross.'

/** The inside angle at the corner where `prev` ends and `wall` starts: 90 at a rectangle's corner. */
function insideAngle(prev: WallInfo, wall: WallInfo): number {
  const turn = Math.atan2(prev.dir.x * wall.dir.y - prev.dir.y * wall.dir.x, prev.dir.x * wall.dir.x + prev.dir.y * wall.dir.y)
  return Math.min(359, Math.max(1, Math.round(180 - (turn * 180) / Math.PI)))
}

interface WallFieldsProps {
  layout: Layout
  wall: WallInfo
  prev: WallInfo
  canRemove: boolean
  units: Units
  dispatch: (action: Action) => void
  /** Show the Split and Remove buttons; off where the Room section already shows them. */
  actions?: boolean
}

export function WallFields({ layout, wall, prev, canRemove, units, dispatch, actions = true }: WallFieldsProps) {
  const [lengthError, setLengthError] = useState<string | null>(null)
  const [angleError, setAngleError] = useState<string | null>(null)
  const ref = wallRef(wall.name)
  const setLength = (length: number): void => {
    let error: string | null = null
    if (length < MIN_WALL) {
      error = `Walls must be at least ${formatLength(MIN_WALL, units)}`
    } else if (!setWallLength(layout, wall.id, length)) {
      error = CROSSING
    }
    setLengthError(error)
    if (!error) {
      dispatch({ type: 'setWallLength', wall: wall.id, length })
    }
  }
  const setAngle = (angle: number): void => {
    const error = setCornerAngle(layout, wall.id, angle) ? null : CROSSING
    setAngleError(error)
    if (!error) {
      dispatch({ type: 'setCornerAngle', wall: wall.id, angle })
    }
  }
  return (
    <fieldset className="wall-fields">
      <legend>{wall.name}</legend>
      <div className="field-row">
        <LengthInput label="Length" valueCm={wall.length} units={units} min={MIN_WALL} error={lengthError} onChange={setLength} />
        <AngleInput label="Corner angle" valueDeg={insideAngle(prev, wall)} error={angleError} onChange={setAngle} />
      </div>
      {actions && (
        <div className="button-row">
          <button type="button" className="quiet" onClick={() => dispatch({ type: 'splitWall', wall: wall.id })}>
            Split {ref}
          </button>
          {canRemove && (
            <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeCorner', id: wall.id })}>
              Remove the corner at the start of {ref}
            </button>
          )}
        </div>
      )}
    </fieldset>
  )
}

interface RoomFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function RoomForm({ state, dispatch }: RoomFormProps) {
  const { room } = state.layout
  const { units } = state
  const walls = roomWalls(room)
  const [across, down] = walls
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
        <ColourField label="Floor colour" value={room.floorColor} onChange={(floorColor) => dispatch({ type: 'updateRoom', patch: { floorColor } })} />
        <ColourField label="Wall colour" value={room.wallColor} onChange={(wallColor) => dispatch({ type: 'updateRoom', patch: { wallColor } })} />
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
      <h3>Walls</h3>
      <p className="hint">Each corner angle is measured inside the room, where the wall before meets this one.</p>
      {walls.map((w, i) => (
        <WallFields
          key={w.id}
          layout={state.layout}
          wall={w}
          prev={walls[(i - 1 + walls.length) % walls.length]!}
          canRemove={walls.length > 3}
          units={units}
          dispatch={dispatch}
        />
      ))}
    </section>
  )
}
