import { useId } from 'react'
import { seatedEyeHeight } from '../domain/ergonomics'
import { formatLength } from '../domain/units'
import type { Action, EditorState } from '../state/actions'
import { LengthInput } from './LengthInput'

interface PersonFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function PersonForm({ state, dispatch }: PersonFormProps) {
  const overrideId = useId()
  const { person, units } = state
  const eye = seatedEyeHeight(person)
  return (
    <section className="panel-section" aria-labelledby="person-heading">
      <h2 id="person-heading">You</h2>
      <p className="hint">Used for screen height and viewing distance. Seated eye height now: {formatLength(eye, units)}.</p>
      <div className="field-row">
        <LengthInput label="Your height" valueCm={person.stature} units={units} min={1} onChange={(stature) => dispatch({ type: 'updatePerson', patch: { stature } })} />
        <LengthInput label="Chair seat height" valueCm={person.seatHeight} units={units} min={1} onChange={(seatHeight) => dispatch({ type: 'updatePerson', patch: { seatHeight } })} />
        <LengthInput
          label="Eyes beyond the desk edge"
          valueCm={person.eyeBeyondDeskEdge}
          units={units}
          onChange={(eyeBeyondDeskEdge) => dispatch({ type: 'updatePerson', patch: { eyeBeyondDeskEdge } })}
        />
      </div>
      <div className="check">
        <input
          id={overrideId}
          type="checkbox"
          checked={person.eyeHeightOverride !== null}
          onChange={(e) => dispatch({ type: 'updatePerson', patch: { eyeHeightOverride: e.currentTarget.checked ? Math.round(eye) : null } })}
        />
        <label htmlFor={overrideId}>I measured my seated eye height</label>
      </div>
      {person.eyeHeightOverride !== null && (
        <div className="field-row">
          <LengthInput
            label="Seated eye height"
            valueCm={person.eyeHeightOverride}
            units={units}
            min={1}
            onChange={(eyeHeightOverride) => dispatch({ type: 'updatePerson', patch: { eyeHeightOverride } })}
          />
        </div>
      )}
    </section>
  )
}
