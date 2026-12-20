import { useId, useState } from 'react'
import { cmToIn, inToCm, type Units } from '../domain/units'

interface LengthInputProps {
  label: string
  valueCm: number
  units: Units
  onChange: (cm: number) => void
  min?: number
  /** Why the last typed value was refused; while set, the field keeps showing what was typed. */
  error?: string | null
}

export function LengthInput({ label, valueCm, units, onChange, min, error = null }: LengthInputProps) {
  const id = useId()
  const hintId = useId()
  const [typed, setTyped] = useState('')
  const shown = units === 'in' ? Math.round(cmToIn(valueCm) * 10) / 10 : Math.round(valueCm * 10) / 10
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="field-input">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={units === 'in' ? 0.5 : 1}
          min={min}
          value={error ? typed : shown}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? hintId : undefined}
          onChange={(e) => {
            setTyped(e.currentTarget.value)
            const v = e.currentTarget.valueAsNumber
            if (!Number.isNaN(v)) {
              onChange(units === 'in' ? inToCm(v) : v)
            }
          }}
        />
        <span className="unit" aria-hidden="true">
          {units === 'in' ? 'in' : 'cm'}
        </span>
      </span>
      {error && (
        <span id={hintId} className="field-hint">
          {error}
        </span>
      )}
    </div>
  )
}
