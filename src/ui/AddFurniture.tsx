import { FURNITURE_LIBRARY } from '../data/furniture'
import type { Action, EditorState } from '../state/actions'

interface AddFurnitureProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function AddFurniture({ state, dispatch }: AddFurnitureProps) {
  const { room } = state.layout
  return (
    <section className="panel-section" aria-labelledby="add-heading">
      <h2 id="add-heading">Add furniture</h2>
      <p className="hint">Typical sizes. Change them to match yours once placed.</p>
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
                at: { x: Math.round(room.width / 2 - t.w / 2), y: Math.round(room.depth / 2 - t.d / 2) },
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
