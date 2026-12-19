import { useId } from 'react'
import { cmToIn, inToCm, type Units } from '../domain/units'

interface LengthInputProps {
  label: string
  valueCm: number
  units: Units
  onChange: (cm: number) => void
  min?: number
}

export function LengthInput({ label, valueCm, units, onChange, min }: LengthInputProps) {
  const id = useId()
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
          value={shown}
          onChange={(e) => {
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
    </div>
  )
}
