import { useEffect, useId, useRef, useState } from 'react'

interface AiDialogProps {
  /** The room, its spec and its check results as text for an AI chat. */
  brief: () => Promise<string>
  onClose: () => void
}

export function AiDialog({ brief, onClose }: AiDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const textField = useRef<HTMLTextAreaElement>(null)
  const titleId = useId()
  const textId = useId()
  const [text, setText] = useState<string | null>(null)
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')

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

  useEffect(() => {
    textField.current?.select()
  }, [text])

  const copyBrief = async (): Promise<void> => {
    const made = await brief()
    try {
      await navigator.clipboard.writeText(made)
      setCopy('copied')
    } catch {
      setText(made)
      setCopy('failed')
    }
  }

  return (
    <dialog ref={dialog} className="share-dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>Use with AI</h2>
      <p className="hint">
        Copy this room into a chat with an AI assistant and ask it for changes. It gets the room as text and every fit check that isn't passing, and it can answer with a
        link that opens its version here, without replacing your saved plan.
      </p>
      <p className="hint">
        An AI that can read web pages can also start from <a href="/llms.txt" target="_blank" rel="noreferrer">llms.txt</a>, which describes the format.
      </p>
      <p role="status" className="hint">
        {copy === 'copied' && 'Room, spec and checks copied for an AI.'}
        {copy === 'failed' && 'Select the text and copy it.'}
      </p>
      {text !== null && (
        <div className="field">
          <label htmlFor={textId}>Text for an AI</label>
          <textarea id={textId} ref={textField} readOnly value={text} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
      <div className="button-row">
        <button type="button" className="primary" onClick={() => void copyBrief()}>
          Copy for AI
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
