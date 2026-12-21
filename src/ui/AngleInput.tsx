import { useId, useRef, useState } from 'react'
import { normaliseAngle } from '../domain/geometry/angle'
import type { Rotation } from '../domain/model'

interface AngleInputProps {
  label: string
  valueDeg: Rotation
  /** `session` stays the same while the field keeps focus, so one typed angle is one undo step. */
  onChange: (deg: Rotation, session: string) => void
  /** Why the last typed angle was refused; while set, the field keeps showing what was typed. */
  error?: string | null
}

let sessions = 0

export function AngleInput({ label, valueDeg, onChange, error = null }: AngleInputProps) {
  const id = useId()
  const hintId = useId()
  const session = useRef(`angle-${++sessions}`)
  const [invalid, setInvalid] = useState(false)
  const [typed, setTyped] = useState('')
  const hint = invalid ? 'Whole degrees, 0 to 359' : error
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
          value={error || invalid ? typed : valueDeg}
          aria-invalid={hint ? true : undefined}
          aria-describedby={hint ? hintId : undefined}
          onFocus={() => {
            session.current = `angle-${++sessions}`
          }}
          onBlur={() => setInvalid(false)}
          onChange={(e) => {
            setTyped(e.currentTarget.value)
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
      {hint && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  )
}
