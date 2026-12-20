import { useEffect, useId, useRef } from 'react'
import { PRESETS, type Preset } from '../domain/presets/presets'

interface NewPlanDialogProps {
  onClose: () => void
  onChoose: (id: Preset['id']) => void
  onSetUp: () => void
}

export function NewPlanDialog({ onClose, onChoose, onSetUp }: NewPlanDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const el = dialog.current
    if (!el || el.open) {
      return
    }
    if (typeof el.showModal === 'function') {
      el.showModal()
    } else {
      el.setAttribute('open', '')
    }
  }, [])

  return (
    <dialog ref={dialog} className="share-dialog new-plan-dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>Start a new plan</h2>
      <p className="hint">This replaces the plan on screen. Undo brings it back.</p>
      <ul className="preset-list">
        <li>
          <button type="button" className="preset" onClick={onSetUp}>
            <strong>Set up step by step</strong>
            <span>Answer a few questions about your room, desk and gear.</span>
          </button>
        </li>
        {PRESETS.map((p) => (
          <li key={p.id}>
            <button type="button" className="preset" onClick={() => onChoose(p.id)}>
              <strong>{p.title}</strong>
              <span>{p.description}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="button-row">
        <button type="button" className="quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  )
}
