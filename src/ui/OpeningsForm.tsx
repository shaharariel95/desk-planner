import type { Opening } from '../domain/model'
import { freeWallSpot } from '../domain/placement'
import type { Action, EditorState } from '../state/actions'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'
import { neighbourRef, wallOptions } from './wallOptions'

const KIND_LABEL: Record<Opening['kind'], string> = { door: 'Door', window: 'Window', opening: 'Open doorway', patio: 'Patio door' }

interface OpeningsFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function OpeningsForm({ state, dispatch }: OpeningsFormProps) {
  const { units } = state
  const { room } = state.layout
  const walls = wallOptions(room)
  const add = (kind: Opening['kind']): void => {
    const id = crypto.randomUUID()
    const width: Record<Opening['kind'], number> = { door: 80, window: 100, opening: 90, patio: 180 }
    const base = { id, ...freeWallSpot(state.layout, width[kind], 'opening', null) }
    const opening: Record<Opening['kind'], Opening> = {
      door: { ...base, kind: 'door', width: width.door, height: 200, hinge: 'start', swing: 'in' },
      window: { ...base, kind: 'window', width: width.window, sill: 90, height: 120 },
      opening: { ...base, kind: 'opening', width: width.opening, height: 200 },
      patio: { ...base, kind: 'patio', width: width.patio, height: 210, opens: 'start' },
    }
    dispatch({ type: 'addOpening', opening: opening[kind] })
  }

  return (
    <section className="panel-section" aria-labelledby="openings-heading">
      <h2 id="openings-heading">Doors and windows</h2>
      {state.layout.openings.length === 0 && <p className="hint">No doors or windows yet. Add one so the checks know how people get in.</p>}
      {state.layout.openings.map((o, index) => {
        const start = neighbourRef(room, o.wall, 'start')
        const end = neighbourRef(room, o.wall, 'end')
        const update = (patch: Record<string, unknown>): void => dispatch({ type: 'updateOpening', id: o.id, patch })
        return (
          <fieldset key={o.id} className="opening">
            <legend>
              {KIND_LABEL[o.kind]} {index + 1}
            </legend>
            <div className="field-row">
              <SelectField label="Wall" value={o.wall} options={walls} onChange={(wall) => update({ wall })} />
              <LengthInput label={`From the corner with ${start}`} valueCm={o.offset} units={units} onChange={(offset) => update({ offset })} />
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
                    { value: 'start', label: `By ${start}` },
                    { value: 'end', label: `By ${end}` },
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
            {o.kind === 'patio' && (
              <div className="field-row">
                <SelectField
                  label="Slides open"
                  value={o.opens}
                  options={[
                    { value: 'start', label: `By ${start}` },
                    { value: 'end', label: `By ${end}` },
                  ]}
                  onChange={(opens) => update({ opens })}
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
        <button type="button" onClick={() => add('patio')}>
          Add patio door
        </button>
      </div>
    </section>
  )
}
