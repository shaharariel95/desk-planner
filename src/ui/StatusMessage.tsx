import { CopyForAiButton } from './CopyForAiButton'

interface StatusMessageProps {
  notice: string | null
  /** What to give back to the AI, when the notice is about a room it sent. */
  problemForAi?: string | null
  onDismiss: () => void
}

export function StatusMessage({ notice, problemForAi = null, onDismiss }: StatusMessageProps) {
  return (
    <div role="status" className={notice ? 'status-message' : undefined}>
      {notice && (
        <>
          <span>{notice}</span>
          {problemForAi !== null && <CopyForAiButton key={problemForAi} text={problemForAi} />}
          <button type="button" className="quiet" onClick={onDismiss}>
            Dismiss
          </button>
        </>
      )}
    </div>
  )
}
