import { useEffect, useId, useRef, useState } from 'react'

interface ShareDialogProps {
  url: string | null
  /** The room, its spec and its check results as text for an AI chat. */
  brief: () => Promise<string>
  onClose: () => void
}

export function ShareDialog({ url, brief, onClose }: ShareDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const fieldId = useId()
  const briefId = useId()
  const briefField = useRef<HTMLTextAreaElement>(null)
  const [briefText, setBriefText] = useState<string | null>(null)
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed' | 'brief-copied' | 'brief-failed'>('idle')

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

  const copyLink = async (): Promise<void> => {
    if (url === null) {
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopy('copied')
    } catch {
      setCopy('failed')
      field.current?.select()
    }
  }

  const copyBrief = async (): Promise<void> => {
    const text = await brief()
    try {
      await navigator.clipboard.writeText(text)
      setCopy('brief-copied')
    } catch {
      setBriefText(text)
      setCopy('brief-failed')
    }
  }

  useEffect(() => {
    briefField.current?.select()
  }, [briefText])

  return (
    <dialog ref={dialog} className="share-dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>Share this plan</h2>
      <p className="hint">The whole plan is inside the link, after the #, so it never reaches a server.</p>
      <div className="field">
        <label htmlFor={fieldId}>Link to this plan</label>
        <input id={fieldId} ref={field} type="text" readOnly value={url ?? 'Making the link…'} onFocus={(e) => e.currentTarget.select()} />
      </div>
      <p role="status" className="hint">
        {copy === 'copied' && 'Link copied.'}
        {copy === 'failed' && 'Select the link and copy it.'}
        {copy === 'brief-copied' && 'Room, spec and checks copied for an AI.'}
        {copy === 'brief-failed' && 'Select the text and copy it.'}
      </p>
      <p className="hint">Copy for AI copies the room as text an AI can read and change, with the fit checks. It can answer with a link that opens its version.</p>
      {briefText !== null && (
        <div className="field">
          <label htmlFor={briefId}>Text for an AI</label>
          <textarea id={briefId} ref={briefField} readOnly value={briefText} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
      <div className="button-row">
        <button type="button" className="primary" onClick={() => void copyLink()} disabled={url === null}>
          Copy link
        </button>
        <button type="button" onClick={() => void copyBrief()}>
          Copy for AI
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
