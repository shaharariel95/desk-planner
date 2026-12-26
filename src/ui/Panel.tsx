import { useEffect, useId, useState } from 'react'
import type { CheckResult } from '../domain/checks/types'
import type { Action, EditorState } from '../state/actions'
import { AddFurniture } from './AddFurniture'
import { ChecksList } from './ChecksList'
import { CompareForm } from './CompareForm'
import { checkSummary } from './formatCheck'
import { ItemList } from './ItemList'
import { ItemProps } from './ItemProps'
import { OpeningsForm } from './OpeningsForm'
import { PersonForm } from './PersonForm'
import { PowerForm } from './PowerForm'
import { RoomForm } from './RoomForm'
import { WallFeaturesForm } from './WallFeaturesForm'
import { WallProps } from './WallProps'
import { WorkstationForm } from './WorkstationForm'

interface PanelProps {
  state: EditorState
  checks: CheckResult[]
  dispatch: (action: Action) => void
  sheet?: { open: boolean; onToggle: () => void; onCopyForAi: () => Promise<boolean> }
}

const COPIED_MS = 3000

function CopyChecks({ onCopy }: { onCopy: () => Promise<boolean> }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) {
      return undefined
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <>
      <button type="button" className="primary" onClick={() => void onCopy().then(setCopied)}>
        {copied ? 'Copied' : 'Copy for AI'}
      </button>
      <span role="status" className="visually-hidden">
        {copied && 'Room, spec and checks copied for an AI.'}
      </span>
    </>
  )
}

export function Panel({ state, checks, dispatch, sheet }: PanelProps) {
  const bodyId = useId()
  const workstation = state.layout.workstations.find((ws) => ws.id === state.selectedId)
  const hasDesk = state.layout.workstations.length > 0
  const hidden = sheet ? !sheet.open : false
  return (
    <aside className={sheet ? 'panel sheet-panel' : 'panel'} aria-label="Room settings and checks">
      {sheet && (
        <div className="sheet-header">
          <p className="sheet-summary" aria-live={sheet.open ? 'off' : 'polite'}>
            {checkSummary(checks)}
          </p>
          <CopyChecks onCopy={sheet.onCopyForAi} />
          <button type="button" aria-expanded={sheet.open} aria-controls={bodyId} onClick={sheet.onToggle}>
            {sheet.open ? 'Hide panel' : 'Show panel'}
          </button>
        </div>
      )}
      <div id={bodyId} className="panel-body" hidden={hidden}>
        <ChecksList checks={checks} units={state.units} />
        <WallProps state={state} dispatch={dispatch} />
        {workstation ? <WorkstationForm state={state} workstation={workstation} dispatch={dispatch} /> : <ItemProps state={state} dispatch={dispatch} />}
        <CompareForm state={state} dispatch={dispatch} />
        <ItemList state={state} dispatch={dispatch} />
        <AddFurniture state={state} dispatch={dispatch} />
        <OpeningsForm state={state} dispatch={dispatch} />
        <WallFeaturesForm state={state} dispatch={dispatch} />
        {hasDesk && <PersonForm state={state} dispatch={dispatch} />}
        {hasDesk && <PowerForm state={state} dispatch={dispatch} />}
        <RoomForm state={state} dispatch={dispatch} />
      </div>
    </aside>
  )
}
