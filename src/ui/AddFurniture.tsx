import { FURNITURE_LIBRARY } from '../data/furniture'
import { interiorPoint } from '../domain/geometry/polygon'
import type { Action, EditorState } from '../state/actions'
import { workstationSpot } from './insert/catalogue'

interface AddFurnitureProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function AddFurniture({ state, dispatch }: AddFurnitureProps) {
  const { room } = state.layout
  const centre = interiorPoint(room)
  return (
    <section className="panel-section" aria-labelledby="add-heading">
      <h2 id="add-heading">Add furniture</h2>
      <div className="button-row add-workstation">
        <button
          type="button"
          onClick={() => dispatch({ type: 'addWorkstation', at: workstationSpot(room) })}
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
                at: { x: Math.round(centre.x - t.w / 2), y: Math.round(centre.y - t.d / 2) },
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
