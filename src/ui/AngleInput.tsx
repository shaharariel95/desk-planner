import { useId, useRef, useState } from 'react'
import { normaliseAngle } from '../domain/geometry/angle'
import type { Rotation } from '../domain/model'

interface AngleInputProps {
  label: string
  valueDeg: Rotation
  /** `session` stays the same while the field keeps focus, so one typed angle is one undo step. */
  onChange: (deg: Rotation, session: string) => void
}

let sessions = 0

export function AngleInput({ label, valueDeg, onChange }: AngleInputProps) {
  const id = useId()
  const hintId = useId()
  const session = useRef(`angle-${++sessions}`)
  const [invalid, setInvalid] = useState(false)
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="field-input">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={359}
          step={1}
          value={valueDeg}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? hintId : undefined}
          onFocus={() => {
            session.current = `angle-${++sessions}`
          }}
          onChange={(e) => {
            const v = e.currentTarget.valueAsNumber
            const whole = Number.isInteger(v)
            setInvalid(!whole)
            if (whole) {
              onChange(normaliseAngle(v), session.current)
            }
          }}
        />
        <span className="unit" aria-hidden="true">
          °
        </span>
      </span>
      {invalid && (
        <span id={hintId} className="field-hint">
          Whole degrees, 0 to 359
        </span>
      )}
    </div>
  )
}
