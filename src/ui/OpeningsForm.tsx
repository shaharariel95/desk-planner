import type { Opening, Wall } from '../domain/model'
import type { Action, EditorState } from '../state/actions'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'

const CORNERS: Record<Wall, { start: string; end: string }> = {
  back: { start: 'left', end: 'right' },
  right: { start: 'back', end: 'front' },
  front: { start: 'right', end: 'left' },
  left: { start: 'front', end: 'back' },
}

const WALL_OPTIONS: { value: Wall; label: string }[] = [
  { value: 'back', label: 'Back wall' },
  { value: 'right', label: 'Right wall' },
  { value: 'front', label: 'Front wall' },
  { value: 'left', label: 'Left wall' },
]

const KIND_LABEL: Record<Opening['kind'], string> = { door: 'Door', window: 'Window', opening: 'Open doorway' }

interface OpeningsFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function OpeningsForm({ state, dispatch }: OpeningsFormProps) {
  const { units } = state
  const add = (kind: Opening['kind']): void => {
    const id = crypto.randomUUID()
    const base = { id, wall: 'back' as const, offset: 20 }
    const opening: Opening =
      kind === 'door'
        ? { ...base, kind, width: 80, height: 200, hinge: 'start', swing: 'in' }
        : kind === 'window'
          ? { ...base, kind, width: 100, sill: 90, height: 120 }
          : { ...base, kind, width: 90, height: 200 }
    dispatch({ type: 'addOpening', opening })
  }

  return (
    <section className="panel-section" aria-labelledby="openings-heading">
      <h2 id="openings-heading">Doors and windows</h2>
      {state.layout.openings.length === 0 && <p className="hint">No doors or windows yet. Add one so the checks know how people get in.</p>}
      {state.layout.openings.map((o, index) => {
        const corners = CORNERS[o.wall] ?? { start: 'first', end: 'second' }
        const update = (patch: Record<string, unknown>): void => dispatch({ type: 'updateOpening', id: o.id, patch })
        return (
          <fieldset key={o.id} className="opening">
            <legend>
              {KIND_LABEL[o.kind]} {index + 1}
            </legend>
            <div className="field-row">
              <SelectField label="Wall" value={o.wall} options={WALL_OPTIONS} onChange={(wall) => update({ wall })} />
              <LengthInput label={`From the ${corners.start} corner`} valueCm={o.offset} units={units} onChange={(offset) => update({ offset })} />
            </div>
            <div className="field-row">
              <LengthInput label="Width" valueCm={o.width} units={units} min={1} onChange={(width) => update({ width })} />
              <LengthInput label="Height" valueCm={o.height} units={units} min={1} onChange={(height) => update({ height })} />
              {o.kind === 'window' && <LengthInput label="Sill height" valueCm={o.sill} units={units} onChange={(sill) => update({ sill })} />}
            </div>
            {o.kind === 'door' && (
              <div className="field-row">
                <SelectField
                  label="Hinges"
                  value={o.hinge}
                  options={[
                    { value: 'start', label: `${corners.start[0]?.toUpperCase()}${corners.start.slice(1)} side` },
                    { value: 'end', label: `${corners.end[0]?.toUpperCase()}${corners.end.slice(1)} side` },
                  ]}
                  onChange={(hinge) => update({ hinge })}
                />
                <SelectField
                  label="Opens"
                  value={o.swing}
                  options={[
                    { value: 'in', label: 'Into the room' },
                    { value: 'out', label: 'Outward' },
                  ]}
                  onChange={(swing) => update({ swing })}
                />
              </div>
            )}
            <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeOpening', id: o.id })}>
              Remove {KIND_LABEL[o.kind].toLowerCase()} {index + 1}
            </button>
          </fieldset>
        )
      })}
      <div className="button-row">
        <button type="button" onClick={() => add('door')}>
          Add door
        </button>
        <button type="button" onClick={() => add('window')}>
          Add window
        </button>
        <button type="button" onClick={() => add('opening')}>
          Add open doorway
        </button>
      </div>
    </section>
  )
}
