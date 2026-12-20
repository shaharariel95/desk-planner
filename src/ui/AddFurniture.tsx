import { FURNITURE_LIBRARY } from '../data/furniture'
import { defaultWorkstation } from '../data/workstation'
import { interiorPoint } from '../domain/geometry/polygon'
import type { Room, Vec2 } from '../domain/model'
import { isRectangle, roomBounds } from '../domain/walls'
import type { Action, EditorState } from '../state/actions'

const DEFAULT_DESK = defaultWorkstation('', { x: 0, y: 0 }).desk

/** A rectangle's workstation goes against the middle of the back wall; any other shape's, around a point on its floor. */
function workstationSpot(room: Room): Vec2 {
  if (isRectangle(room)) {
    const b = roomBounds(room)
    return { x: Math.max(b.x, Math.round(b.x + b.w / 2 - DEFAULT_DESK.width / 2)), y: b.y }
  }
  const p = interiorPoint(room)
  return { x: Math.round(p.x - DEFAULT_DESK.width / 2), y: Math.round(p.y - DEFAULT_DESK.depth / 2) }
}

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
