import { useMemo, useState } from 'react'
import { runChecks } from './domain/checks/runChecks'
import { describeLayout } from './domain/describe'
import type { Wall } from './domain/model'
import { resolveScene } from './domain/scene/resolveScene'
import { initialEditorState } from './state/reducer'
import { useEditor } from './state/useEditor'
import { Panel } from './ui/Panel'
import { TitleBlock } from './ui/TitleBlock'
import { Toolbar } from './ui/Toolbar'
import { panelId, tabId, type SheetView } from './ui/sheetView'
import { ViewTabs } from './ui/ViewTabs'
import { wallName } from './domain/walls'
import { ElevationView } from './views/elevation/ElevationView'
import { PlanView } from './views/plan/PlanView'
import { ThreeTab } from './views/three/ThreeTab'
import './ui/app.css'

function App() {
  const { state, dispatch, undo, redo, canUndo, canRedo } = useEditor(initialEditorState)
  const scene = useMemo(() => resolveScene(state.layout, state.person), [state.layout, state.person])
  const checks = useMemo(() => runChecks(scene, state.power), [scene, state.power])
  const description = useMemo(() => describeLayout(scene, checks, state.units), [scene, checks, state.units])
  const [view, setView] = useState<SheetView>('plan')
  const [wall, setWall] = useState<Wall>('back')
  const drawing = { plan: 'plan view', elevation: `${wallName(wall).toLowerCase()} elevation`, '3d': '3D view' }[view]

  return (
    <div className="app">
      <header className="app-header">
        <h1>Desk Planner</h1>
        <p>Drag furniture on the plan, or select it and use the arrow keys. Shift moves 10 cm, R rotates.</p>
        <Toolbar canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} />
      </header>
      <main className="workspace">
        <div className="sheet">
          <ViewTabs view={view} onChange={setView} />
          <div className="sheet-drawing" role="tabpanel" id={panelId(view)} aria-labelledby={tabId(view)}>
            {view === 'plan' && <PlanView scene={scene} checks={checks} state={state} dispatch={dispatch} description={description.join(' ')} />}
            {view === 'elevation' && <ElevationView scene={scene} checks={checks} wall={wall} onWall={setWall} units={state.units} />}
            {view === '3d' && <ThreeTab scene={scene} checks={checks} units={state.units} description={description.join(' ')} />}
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
            <TitleBlock layout={state.layout} checks={checks} units={state.units} drawing={drawing} />
          </div>
        </div>
        <Panel state={state} checks={checks} dispatch={dispatch} />
      </main>
    </div>
  )
}

export default App
