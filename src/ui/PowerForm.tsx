import { POWER_PRESETS } from '../data/workstation'
import type { PowerSettings } from '../domain/model'
import type { Action, EditorState } from '../state/actions'
import { NumberField } from './NumberField'
import { SelectField } from './SelectField'

const CIRCUITS: { value: PowerSettings['preset']; label: string }[] = [
  { value: '230v-16a', label: `230 V, 16 A (${POWER_PRESETS['230v-16a']} W)` },
  { value: '120v-15a', label: `120 V, 15 A (${POWER_PRESETS['120v-15a']} W)` },
  { value: 'custom', label: 'Other rating' },
]

interface PowerFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function PowerForm({ state, dispatch }: PowerFormProps) {
  const { power } = state
  return (
    <section className="panel-section" aria-labelledby="power-heading">
      <h2 id="power-heading">Power</h2>
      <div className="field-row">
        <SelectField label="Circuit" value={power.preset} options={CIRCUITS} onChange={(preset) => dispatch({ type: 'setPower', patch: { preset } })} />
        {power.preset === 'custom' && (
          <NumberField
            label="Circuit rating"
            unit="W"
            min={1}
            value={power.ratingW}
            onChange={(ratingW) => dispatch({ type: 'setPower', patch: { ratingW: ratingW ?? power.ratingW } })}
          />
        )}
      </div>
    </section>
  )
}
