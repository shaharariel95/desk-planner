import { useId } from 'react'
import type { Wall } from '../domain/model'
import type { Action, EditorState, ItemPatch } from '../state/actions'
import { AngleInput } from './AngleInput'
import { ColourField } from './ColourField'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'
import { wallOptions } from './wallOptions'

interface ItemPropsProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function ItemProps({ state, dispatch }: ItemPropsProps) {
  const labelId = useId()
  const item = state.layout.items.find((i) => i.id === state.selectedId)
  if (!item) {
    return null
  }
  const { units } = state
  const update = (patch: ItemPatch): void => dispatch({ type: 'updateItem', id: item.id, patch })
  const mount = item.wall
  return (
    <section className="panel-section" aria-labelledby="selected-heading">
      <h2 id="selected-heading">Selected: {item.label}</h2>
      <div className="field">
        <label htmlFor={labelId}>Name</label>
        <input id={labelId} type="text" value={item.label} onChange={(e) => update({ label: e.currentTarget.value })} />
      </div>
      {mount ? (
        <div className="field-row">
          <SelectField<Wall>
            label="Wall"
            value={mount.wall}
            options={wallOptions(state.layout.room)}
            onChange={(wall) => update({ wall: { ...mount, wall } })}
          />
          <LengthInput label="Along the wall" valueCm={mount.offset} units={units} onChange={(offset) => update({ wall: { ...mount, offset } })} />
          <LengthInput label="Bottom edge height" valueCm={mount.z} units={units} onChange={(z) => update({ wall: { ...mount, z } })} />
        </div>
      ) : (
        <div className="field-row">
          <LengthInput label="From the left wall" valueCm={item.x} units={units} onChange={(x) => update({ x })} />
          <LengthInput label="From the back wall" valueCm={item.y} units={units} onChange={(y) => update({ y })} />
        </div>
      )}
      <div className="field-row">
        <LengthInput label="Width" valueCm={item.w} units={units} min={1} onChange={(w) => update({ w })} />
        <LengthInput label={mount ? 'Depth from wall' : 'Depth'} valueCm={item.d} units={units} min={1} onChange={(d) => update({ d })} />
        <LengthInput label="Height" valueCm={item.h} units={units} min={1} onChange={(h) => update({ h })} />
      </div>
      <div className="field-row">
        <ColourField label="Colour" value={item.color} onChange={(color) => update({ color })} />
      </div>
      {!mount && (
        <div className="field-row field-row-end">
          <AngleInput
            label="Angle"
            valueDeg={item.rotation}
            onChange={(rotation, gesture) => dispatch({ type: 'turnItem', id: item.id, rotation, gesture })}
          />
          <button type="button" onClick={() => dispatch({ type: 'rotateItem', id: item.id, step: 90 })}>
            Rotate 90°
          </button>
        </div>
      )}
      <div className="button-row">
        <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeItem', id: item.id })}>
          Remove {item.label}
        </button>
      </div>
    </section>
  )
}
