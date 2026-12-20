import { FURNITURE_LIBRARY } from '../data/furniture'
import { defaultWorkstation } from '../data/workstation'
import { roomBounds } from '../domain/walls'
import type { Action, EditorState } from '../state/actions'

const DEFAULT_DESK_WIDTH = defaultWorkstation('', { x: 0, y: 0 }).desk.width

interface AddFurnitureProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function AddFurniture({ state, dispatch }: AddFurnitureProps) {
  const room = roomBounds(state.layout.room)
  return (
    <section className="panel-section" aria-labelledby="add-heading">
      <h2 id="add-heading">Add furniture</h2>
      <div className="button-row add-workstation">
        <button
          type="button"
          onClick={() => dispatch({ type: 'addWorkstation', at: { x: Math.max(0, Math.round(room.w / 2 - DEFAULT_DESK_WIDTH / 2)), y: 0 } })}
        >
          Add workstation
        </button>
      </div>
      <p className="hint">A workstation is a desk with its monitors, computers and chair, laid out for you. Furniture comes in typical sizes; change them to match yours once placed.</p>
      <div className="chip-grid">
        {FURNITURE_LIBRARY.map((t) => (
          <button
            key={t.kind}
            type="button"
            className="chip"
            onClick={() =>
              dispatch({
                type: 'addItem',
                kind: t.kind,
                at: { x: Math.round(room.w / 2 - t.w / 2), y: Math.round(room.d / 2 - t.d / 2) },
              })
            }
          >
            {t.label}
          </button>
        ))}
      </div>
    </section>
  )
}
