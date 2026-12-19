import type { Action, EditorState } from '../state/actions'

interface ItemListProps {
  state: EditorState
  dispatch: (action: Action) => void
}

export function ItemList({ state, dispatch }: ItemListProps) {
  const entries = [...state.layout.workstations, ...state.layout.items]
  return (
    <section className="panel-section" aria-labelledby="items-heading">
      <h2 id="items-heading">In the room</h2>
      {entries.length === 0 ? (
        <p className="hint">Nothing placed yet. Add furniture below, then drag it on the plan or move it with the arrow keys.</p>
      ) : (
        <ul className="item-list">
          {entries.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={state.selectedId === item.id}
                className={state.selectedId === item.id ? 'selected' : undefined}
                onClick={() => dispatch({ type: 'select', id: item.id })}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
