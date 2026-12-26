import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { consoleGreeting } from './consoleGreeting'
import { hasPlanLink, loadInitial } from './state/persistence'
import { CrashFallback } from './ui/CrashFallback'
import { ErrorBoundary } from './views/three/ErrorBoundary'

function storage(): Pick<Storage, 'getItem'> {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null }
  }
}

const hash = window.location.hash

console.info(consoleGreeting(window.location.origin))

window.addEventListener('hashchange', () => {
  if (hasPlanLink(window.location.hash)) {
    window.location.reload()
  }
})

void loadInitial({ hash, storage: storage() }).then(({ state, notice, problemForAi, aiRoom, holdAutosave, firstVisit }) => {
  if (hasPlanLink(hash)) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary fallback={<CrashFallback reload={() => window.location.reload()} />}>
        <App
          initial={state}
          initialNotice={notice}
          initialProblemForAi={problemForAi}
          initialAiRoom={aiRoom}
          holdAutosave={holdAutosave}
          firstVisit={firstVisit}
        />
      </ErrorBoundary>
    </StrictMode>,
  )
})
