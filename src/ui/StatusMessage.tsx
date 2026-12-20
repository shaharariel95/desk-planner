interface StatusMessageProps {
  notice: string | null
  onDismiss: () => void
}

export function StatusMessage({ notice, onDismiss }: StatusMessageProps) {
  return (
    <div role="status" className={notice ? 'status-message' : undefined}>
      {notice && (
        <>
          <span>{notice}</span>
          <button type="button" className="quiet" onClick={onDismiss}>
            Dismiss
          </button>
        </>
      )}
    </div>
  )
}
