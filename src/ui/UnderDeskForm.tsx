import type { UnderDeskUnit, Workstation } from '../domain/model'
import type { Action, EditorState, UnderDeskPatch } from '../state/actions'
import { LengthInput } from './LengthInput'
import { SelectField } from './SelectField'

interface UnderDeskFormProps {
  state: EditorState
  workstation: Workstation
  dispatch: (action: Action) => void
}

export function UnderDeskForm({ state, workstation: ws, dispatch }: UnderDeskFormProps) {
  const { units } = state
  const add = (): void => {
    const unit: UnderDeskUnit = { id: crypto.randomUUID(), label: 'Drawer unit', w: 40, d: 45, h: 55, side: 'left' }
    dispatch({ type: 'addUnderDesk', workstationId: ws.id, unit })
  }

  return (
    <fieldset className="opening">
      <legend>Under the desk</legend>
      {ws.underDesk.map((u, index) => {
        const update = (patch: UnderDeskPatch): void => dispatch({ type: 'updateUnderDesk', workstationId: ws.id, id: u.id, patch })
        return (
          <fieldset key={u.id} className="opening">
            <legend>Unit {index + 1}</legend>
            <div className="field-row">
              <div className="field">
                <label htmlFor={`${u.id}-name`}>Name</label>
                <input id={`${u.id}-name`} type="text" value={u.label} onChange={(e) => update({ label: e.currentTarget.value })} />
              </div>
              <SelectField
                label="Side"
                value={u.side}
                options={[
                  { value: 'left', label: 'Left' },
                  { value: 'right', label: 'Right' },
                ]}
                onChange={(side) => update({ side })}
              />
            </div>
            <div className="field-row">
              <LengthInput label="Width" valueCm={u.w} units={units} min={1} onChange={(w) => update({ w })} />
              <LengthInput label="Depth" valueCm={u.d} units={units} min={1} onChange={(d) => update({ d })} />
              <LengthInput label="Height" valueCm={u.h} units={units} min={1} onChange={(h) => update({ h })} />
            </div>
            <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeUnderDesk', workstationId: ws.id, id: u.id })}>
              Remove {u.label} {index + 1}
            </button>
          </fieldset>
        )
      })}
      <div className="button-row">
        <button type="button" onClick={add}>
          Add drawer unit
        </button>
      </div>
    </fieldset>
  )
}
