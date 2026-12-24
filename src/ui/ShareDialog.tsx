import { useEffect, useId, useRef, useState } from 'react'

interface ShareDialogProps {
  url: string | null
  onClose: () => void
}

export function ShareDialog({ url, onClose }: ShareDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const fieldId = useId()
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
      </p>
      <div className="button-row">
        <button type="button" className="primary" onClick={() => void copyLink()} disabled={url === null}>
          Copy link
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
