import { useId } from 'react'

interface ColourFieldProps {
  label: string
  value: string | undefined
  /** Gets undefined to go back to the usual colour. */
  onChange: (value: string | undefined) => void
}

export function ColourField({ label, value, onChange }: ColourFieldProps) {
  const id = useId()
  return (
    <div className="field colour-field">
      <label htmlFor={id}>{label}</label>
      <span className="colour-input">
        <input id={id} type="color" value={value ?? '#ffffff'} onChange={(e) => onChange(e.currentTarget.value)} />
        {value ? (
          <button type="button" className="quiet" aria-label={`Clear: ${label}`} onClick={() => onChange(undefined)}>
            Clear
          </button>
        ) : (
          <span className="hint">Not set</span>
        )}
      </span>
    </div>
  )
}
