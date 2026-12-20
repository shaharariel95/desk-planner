import { useId, useMemo, useState } from 'react'
import { describeChange, diffLayouts } from '../domain/compare/diff'
import type { Action, EditorState } from '../state/actions'

interface CompareFormProps {
  state: EditorState
  dispatch: (action: Action) => void
}

function NameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const id = useId()
  const [draft, setDraft] = useState(name)
  const [seen, setSeen] = useState(name)
  if (name !== seen) {
    setSeen(name)
    if (draft.trim() !== name) {
      setDraft(name)
    }
  }
  return (
    <div className="field">
      <label htmlFor={id}>Name of this layout</label>
      <input
        id={id}
        type="text"
        value={draft}
        onChange={(e) => {
          setDraft(e.currentTarget.value)
          onRename(e.currentTarget.value)
        }}
        onBlur={() => setDraft(name)}
      />
    </div>
  )
}

export function CompareForm({ state, dispatch }: CompareFormProps) {
  const id = useId()
  const { compare, layout, units } = state
  const changes = useMemo(() => {
    if (!compare) {
      return []
    }
    const [before, after] = compare.showingBefore ? [layout, compare.other] : [compare.other, layout]
    return diffLayouts(before, after).map((c) => describeChange(c, units))
  }, [compare, layout, units])

  if (!compare) {
    return (
      <section className="panel-section" aria-labelledby={`${id}-heading`}>
        <h2 id={`${id}-heading`}>Compare</h2>
        <p className="hint">Keep this layout as Before, then change a copy and see what changes.</p>
        <button type="button" onClick={() => dispatch({ type: 'startCompare' })}>
          Start comparing
        </button>
      </section>
    )
  }

  const options = compare.showingBefore
    ? [
        { name: layout.name, active: true },
        { name: compare.other.name, active: false },
      ]
    : [
        { name: compare.other.name, active: false },
        { name: layout.name, active: true },
      ]

  return (
    <section className="panel-section" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`}>Compare</h2>
      <fieldset className="wall-picker">
        <legend>Showing</legend>
        {options.map((o) => (
          <label key={o.active ? 'active' : 'other'}>
            <input
              type="radio"
              name={`${id}-showing`}
              checked={o.active}
              onChange={() => {
                if (!o.active) {
                  dispatch({ type: 'switchLayout' })
                }
              }}
            />
            {o.name}
          </label>
        ))}
      </fieldset>
      <NameField name={layout.name} onRename={(name) => dispatch({ type: 'renameLayout', name })} />
      <label className="check">
        <input type="checkbox" checked={compare.ghost} onChange={(e) => dispatch({ type: 'setGhost', on: e.currentTarget.checked })} />
        Show the other layout as a ghost
      </label>
      <h3 id={`${id}-changes`}>What changes</h3>
      {changes.length === 0 ? (
        <p className="hint">No changes</p>
      ) : (
        <ul aria-labelledby={`${id}-changes`} className="change-list">
          {changes.map((text, i) => (
            <li key={i}>{text}</li>
          ))}
        </ul>
      )}
      <button type="button" className="quiet" onClick={() => dispatch({ type: 'endCompare' })}>
        Stop comparing
      </button>
    </section>
  )
}
