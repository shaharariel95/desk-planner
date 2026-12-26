import { useEffect, useId, useRef, useState } from 'react'
import type { PersistedState } from '../domain/schema'
import { brokenRoomForAi } from '../state/aiProblem'
import { CopyForAiButton } from './CopyForAiButton'
import { copyText } from './copyText'

interface AiDialogProps {
  /** The room, its spec and its check results as text for an AI chat. */
  brief: () => Promise<string>
  /** Opens a room pasted from an AI in place of the current plan; `ignored` lists what in it had no effect. */
  onOpen: (state: PersistedState, ignored: string[]) => void
  onClose: () => void
}

export function AiDialog({ brief, onOpen, onClose }: AiDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const textField = useRef<HTMLTextAreaElement>(null)
  const titleId = useId()
  const textId = useId()
  const [text, setText] = useState<string | null>(null)
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')
  const pasteId = useId()
  const [pasted, setPasted] = useState('')
  const [pasteError, setPasteError] = useState<string | null>(null)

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
    const making = brief()
    try {
      await copyText(making)
      setCopy('copied')
    } catch {
      setText(await making)
      setCopy('failed')
    }
  }

  const openPasted = async (): Promise<void> => {
    const { readPastedRoom } = await import('../state/roomLink')
    const room = await readPastedRoom(pasted)
    if (!room.ok) {
      setPasteError(room.reason)
      return
    }
    onOpen(room.state, room.ignored)
    onClose()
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
      </div>
      <h3>Open its answer</h3>
      <p className="hint">If the AI answers with a room spec rather than a link, or its link is too long to click, paste its answer here. This replaces the plan you see, and Undo brings it back.</p>
      <div className="field">
        <label htmlFor={pasteId}>Room from an AI</label>
        <textarea id={pasteId} value={pasted} onChange={(e) => setPasted(e.currentTarget.value)} />
      </div>
      <p role="status" className="hint">
        {pasteError !== null && `That room couldn't be opened: ${pasteError}.`}
      </p>
      {pasteError !== null && (
        <div className="button-row">
          <CopyForAiButton key={pasteError} text={brokenRoomForAi(pasteError)} />
        </div>
      )}
      <div className="button-row">
        <button type="button" onClick={() => void openPasted()}>
          Open room
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}
