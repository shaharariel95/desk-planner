import type { CheckResult } from '../domain/checks/types'
import type { Action, EditorState } from '../state/actions'
import { AddFurniture } from './AddFurniture'
import { ChecksList } from './ChecksList'
import { CompareForm } from './CompareForm'
import { ItemList } from './ItemList'
import { ItemProps } from './ItemProps'
import { OpeningsForm } from './OpeningsForm'
import { PersonForm } from './PersonForm'
import { PowerForm } from './PowerForm'
import { RoomForm } from './RoomForm'
import { WallFeaturesForm } from './WallFeaturesForm'
import { WorkstationForm } from './WorkstationForm'

interface PanelProps {
  state: EditorState
  checks: CheckResult[]
  dispatch: (action: Action) => void
}

export function Panel({ state, checks, dispatch }: PanelProps) {
  const workstation = state.layout.workstations.find((ws) => ws.id === state.selectedId)
  const hasDesk = state.layout.workstations.length > 0
  return (
    <aside className="panel" aria-label="Room settings and checks">
      <ChecksList checks={checks} units={state.units} />
      {workstation ? <WorkstationForm state={state} workstation={workstation} dispatch={dispatch} /> : <ItemProps state={state} dispatch={dispatch} />}
      <CompareForm state={state} dispatch={dispatch} />
      <ItemList state={state} dispatch={dispatch} />
      <AddFurniture state={state} dispatch={dispatch} />
      <OpeningsForm state={state} dispatch={dispatch} />
      <WallFeaturesForm state={state} dispatch={dispatch} />
      {hasDesk && <PersonForm state={state} dispatch={dispatch} />}
      {hasDesk && <PowerForm state={state} dispatch={dispatch} />}
      <RoomForm state={state} dispatch={dispatch} />
    </aside>
  )
}
