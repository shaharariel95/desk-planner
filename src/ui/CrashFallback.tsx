import { STORAGE_KEY } from '../state/persistence'

interface CrashFallbackProps {
  reload: () => void
}

export function CrashFallback({ reload }: CrashFallbackProps) {
  const startOver = (): void => {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage may be blocked; reloading still starts from a blank room then.
    }
    reload()
  }
  return (
    <main className="crash-fallback">
      <h1>Desk Planner</h1>
      <p>This plan couldn't be drawn. Reload to try again, or start over with a blank room.</p>
      <button type="button" onClick={startOver}>
        Start a blank room
      </button>
    </main>
  )
}
