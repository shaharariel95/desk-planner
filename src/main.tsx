import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadInitial } from './state/persistence'
import { tokenFromHash } from './state/shareLink'

function storage(): Pick<Storage, 'getItem'> {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null }
  }
}

const hash = window.location.hash

void loadInitial({ hash, storage: storage() }).then(({ state, notice, holdAutosave }) => {
  if (tokenFromHash(hash) !== null) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App initial={state} initialNotice={notice} holdAutosave={holdAutosave} />
    </StrictMode>,
  )
})
