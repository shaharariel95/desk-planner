import { useMemo, useReducer } from 'react'
import { runChecks } from './domain/checks/runChecks'
import { describeLayout } from './domain/describe'
import { resolveScene } from './domain/scene/resolveScene'
import { initialEditorState, reducer } from './state/reducer'
import { Panel } from './ui/Panel'
import { TitleBlock } from './ui/TitleBlock'
import { PlanView } from './views/plan/PlanView'
import './ui/app.css'

function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialEditorState)
  const scene = useMemo(() => resolveScene(state.layout, state.person), [state.layout, state.person])
  const checks = useMemo(() => runChecks(scene, state.power), [scene, state.power])
  const description = useMemo(() => describeLayout(scene, checks, state.units), [scene, checks, state.units])

  return (
    <div className="app">
      <header className="app-header">
        <h1>Desk Planner</h1>
        <p>Drag furniture on the plan, or select it and use the arrow keys. Shift moves 10 cm, R rotates.</p>
      </header>
      <main className="workspace">
        <div className="sheet">
          <div className="sheet-drawing">
            <PlanView scene={scene} checks={checks} state={state} dispatch={dispatch} description={description.join(' ')} />
          </div>
          <div className="sheet-footer">
            <details className="as-text">
              <summary>Layout as text</summary>
              <ul>
                {description.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </details>
            <TitleBlock layout={state.layout} checks={checks} units={state.units} />
          </div>
        </div>
        <Panel state={state} checks={checks} dispatch={dispatch} />
      </main>
    </div>
  )
}

export default App
