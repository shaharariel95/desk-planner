import type { Wall, WallFeature } from '../domain/model'
import type { Action, EditorState, WallFeaturePatch } from '../state/actions'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'

const START_CORNER: Record<Wall, string> = { back: 'left', right: 'back', front: 'right', left: 'front' }

const WALL_OPTIONS: { value: Wall; label: string }[] = [
  { value: 'back', label: 'Back wall' },
  { value: 'right', label: 'Right wall' },
  { value: 'front', label: 'Front wall' },
  { value: 'left', label: 'Left wall' },
]

const KIND_LABEL: Record<WallFeature['kind'], string> = {
  socket: 'Socket',
  radiator: 'Radiator',
  switch: 'Switch',
  pipe: 'Pipe',
  other: 'Wall feature',
}

const KIND_OPTIONS = (Object.keys(KIND_LABEL) as WallFeature['kind'][]).map((value) => ({ value, label: KIND_LABEL[value] }))

interface WallFeaturesFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function WallFeaturesForm({ state, dispatch }: WallFeaturesFormProps) {
  const { units } = state
  const add = (): void => {
    const feature: WallFeature = { id: crypto.randomUUID(), kind: 'socket', wall: 'back', offset: 20, width: 8, z: 30, height: 8, protrusion: 1 }
    dispatch({ type: 'addWallFeature', feature })
  }

  return (
    <section className="panel-section" aria-labelledby="features-heading">
      <h2 id="features-heading">Sockets, radiators and pipes</h2>
      {state.layout.wallFeatures.length === 0 && <p className="hint">Add radiators and sockets so the checks keep them clear and reachable.</p>}
      {state.layout.wallFeatures.map((f, index) => {
        const update = (patch: WallFeaturePatch): void => dispatch({ type: 'updateWallFeature', id: f.id, patch })
        const name = `${KIND_LABEL[f.kind]} ${index + 1}`
        return (
          <fieldset key={f.id} className="opening">
            <legend>{name}</legend>
            <div className="field-row">
              <SelectField label="Kind" value={f.kind} options={KIND_OPTIONS} onChange={(kind) => update({ kind })} />
              <SelectField label="Wall" value={f.wall} options={WALL_OPTIONS} onChange={(wall) => update({ wall })} />
            </div>
            <div className="field-row">
              <LengthInput label={`From the ${START_CORNER[f.wall]} corner`} valueCm={f.offset} units={units} onChange={(offset) => update({ offset })} />
              <LengthInput label="Width" valueCm={f.width} units={units} min={1} onChange={(width) => update({ width })} />
            </div>
            <div className="field-row">
              <LengthInput label="Bottom above floor" valueCm={f.z} units={units} onChange={(z) => update({ z })} />
              <LengthInput label="Height" valueCm={f.height} units={units} min={1} onChange={(height) => update({ height })} />
              <LengthInput label="Sticks out" valueCm={f.protrusion} units={units} min={1} onChange={(protrusion) => update({ protrusion })} />
            </div>
            <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeWallFeature', id: f.id })}>
              Remove {name.toLowerCase()}
            </button>
          </fieldset>
        )
      })}
      <div className="button-row">
        <button type="button" onClick={add}>
          Add wall feature
        </button>
      </div>
    </section>
  )
}
