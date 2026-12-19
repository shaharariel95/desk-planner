import type { CheckResult } from '../domain/checks/types'
import type { Action, EditorState } from '../state/actions'
import { AddFurniture } from './AddFurniture'
import { ChecksList } from './ChecksList'
import { ItemList } from './ItemList'
import { ItemProps } from './ItemProps'
import { OpeningsForm } from './OpeningsForm'
import { RoomForm } from './RoomForm'
import { WallFeaturesForm } from './WallFeaturesForm'

interface PanelProps {
  state: EditorState
  checks: CheckResult[]
  dispatch: (action: Action) => void
}

export function Panel({ state, checks, dispatch }: PanelProps) {
  return (
    <aside className="panel" aria-label="Room settings and checks">
      <ChecksList checks={checks} units={state.units} />
      <ItemProps state={state} dispatch={dispatch} />
      <ItemList state={state} dispatch={dispatch} />
      <AddFurniture state={state} dispatch={dispatch} />
      <OpeningsForm state={state} dispatch={dispatch} />
      <WallFeaturesForm state={state} dispatch={dispatch} />
      <RoomForm state={state} dispatch={dispatch} />
    </aside>
  )
}
