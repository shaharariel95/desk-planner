import { DEFAULT_WATTS } from '../domain/checks/thresholds'
import type { Computer, Workstation } from '../domain/model'
import type { Action, ComputerPatch, EditorState } from '../state/actions'
import { LengthInput } from './LengthInput'
import { NumberField } from './NumberField'
import { SelectField } from './SelectField'

const MAX_COMPUTERS = 4

const KINDS: { value: Computer['kind']; label: string }[] = [
  { value: 'tower', label: 'Tower' },
  { value: 'mini', label: 'Mini PC' },
  { value: 'laptop', label: 'Laptop' },
]

const PLACES: { value: Computer['place']; label: string }[] = [
  { value: 'under-left', label: 'Under the desk, left' },
  { value: 'under-right', label: 'Under the desk, right' },
  { value: 'desk-left', label: 'On the desk, left' },
  { value: 'desk-right', label: 'On the desk, right' },
]

interface ComputersFormProps {
  state: EditorState
  workstation: Workstation
  dispatch: (action: Action) => void
}

export function ComputersForm({ state, workstation: ws, dispatch }: ComputersFormProps) {
  const { units } = state
  const full = ws.computers.length >= MAX_COMPUTERS
  const add = (): void => {
    const computer: Computer = {
      id: crypto.randomUUID(),
      kind: 'tower',
      label: `Computer ${ws.computers.length + 1}`,
      w: 20,
      d: 45,
      h: 45,
      place: 'under-right',
    }
    dispatch({ type: 'addComputer', workstationId: ws.id, computer })
  }

  return (
    <fieldset className="opening">
      <legend>Computers</legend>
      {ws.computers.map((c, index) => {
        const update = (patch: ComputerPatch): void => dispatch({ type: 'updateComputer', workstationId: ws.id, id: c.id, patch })
        return (
          <fieldset key={c.id} className="opening">
            <legend>Computer {index + 1}</legend>
            <div className="field-row">
              <div className="field">
                <label htmlFor={`${c.id}-name`}>Name</label>
                <input id={`${c.id}-name`} type="text" value={c.label} onChange={(e) => update({ label: e.currentTarget.value })} />
              </div>
              <SelectField label="Kind" value={c.kind} options={KINDS} onChange={(kind) => update({ kind })} />
            </div>
            <div className="field-row">
              <SelectField label="Where" value={c.place} options={PLACES} onChange={(place) => update({ place })} />
              {c.kind === 'laptop' && (
                <SelectField
                  label="Laptop"
                  value={c.laptopMode ?? 'open'}
                  options={[
                    { value: 'open', label: 'Open, in use' },
                    { value: 'closed-vertical', label: 'Closed, in a vertical stand' },
                  ]}
                  onChange={(laptopMode) => update({ laptopMode })}
                />
              )}
            </div>
            <div className="field-row">
              <LengthInput label="Width" valueCm={c.w} units={units} min={1} onChange={(w) => update({ w })} />
              <LengthInput label="Depth" valueCm={c.d} units={units} min={1} onChange={(d) => update({ d })} />
              <LengthInput label="Height" valueCm={c.h} units={units} min={1} onChange={(h) => update({ h })} />
              <NumberField
                label="Typical power"
                unit="W"
                min={0}
                value={c.watts}
                placeholder={`${DEFAULT_WATTS[c.kind]}`}
                onChange={(watts) => update({ watts })}
              />
            </div>
            <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeComputer', workstationId: ws.id, id: c.id })}>
              Remove {c.label}
            </button>
          </fieldset>
        )
      })}
      <div className="button-row">
        <button type="button" onClick={add} disabled={full}>
          Add computer
        </button>
      </div>
      {full && <p className="hint">Four computers is the most one desk takes here.</p>}
    </fieldset>
  )
}
