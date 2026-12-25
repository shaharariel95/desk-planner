import { useId } from 'react'

interface NumberFieldProps {
  label: string
  unit: string
  value: number | undefined
  onChange: (value: number | undefined) => void
  min?: number
  max?: number
  step?: number
  placeholder?: string
}

/** A plain number input for values that aren't lengths (kg, W, inches of diagonal). Empty means "not set". */
export function NumberField({ label, unit, value, onChange, min, max, step = 1, placeholder }: NumberFieldProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="field-input">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          value={value ?? ''}
          onChange={(e) => {
            const v = e.currentTarget.valueAsNumber
            onChange(Number.isNaN(v) ? undefined : v)
          }}
        />
        <span className="unit" aria-hidden="true">
          {unit}
        </span>
      </span>
    </div>
  )
}
