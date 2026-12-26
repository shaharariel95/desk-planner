import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { runChecks } from './domain/checks/runChecks'
import { describeLayout } from './domain/describe'
import type { Layout, Wall } from './domain/model'
import { resolveScene } from './domain/scene/resolveScene'
import { toPersisted } from './domain/schema'
import type { EditorState } from './state/actions'
import { ignoredForAi, ignoredNotice } from './state/aiProblem'
import { AI_ROOM_KEY, AUTOSAVE_MS, fileName, parseFile, STORAGE_FAILED_NOTICE, STORAGE_KEY } from './state/persistence'
import { initialEditorState } from './state/reducer'
import { encodeShare, shareHash } from './state/shareLink'
import { useEditor } from './state/useEditor'
import { copyText } from './ui/copyText'
import { download } from './ui/download'
import { serializeSvg, svgToPng, viewBoxSize } from './ui/exportDrawing'
import { planFromAnswers, type OnboardingAnswers } from './domain/presets/onboarding'
import { presetById, type Preset } from './domain/presets/presets'
import { Onboarding } from './ui/Onboarding'
import { PHONE_QUERY, useMediaQuery } from './ui/useMediaQuery'
import { NewPlanDialog } from './ui/NewPlanDialog'
import { InsertRail } from './ui/insert/InsertRail'
import { Panel } from './ui/Panel'
import { AgentLink } from './ui/AgentLink'
import { AiDialog } from './ui/AiDialog'
import { ShareDialog } from './ui/ShareDialog'
import { StatusMessage } from './ui/StatusMessage'
import { TitleBlock } from './ui/TitleBlock'
import { Toolbar } from './ui/Toolbar'
import { panelId, tabId, type SheetView } from './ui/sheetView'
import { ViewTabs } from './ui/ViewTabs'
import { roomWalls, wallName, wallNoun } from './domain/walls'
import { loadElevation, useElevationModule } from './views/elevation/loadElevation'
import { PlanView } from './views/plan/PlanView'
import { PrintSheet } from './views/print/PrintSheet'
import { ThreeTab } from './views/three/ThreeTab'
import './ui/app.css'

/** Fallback delay before preloading the elevations where the browser has no idle callback. */
const IDLE_PRELOAD_MS = 2000

interface AppProps {
  initial?: EditorState
  initialNotice?: string | null
  /** What to give back to the AI, when `initialNotice` is about a room it sent. */
  initialProblemForAi?: string | null
  /** The room as the AI last sent it, when the plan started as one. */
  initialAiRoom?: Layout | null
  holdAutosave?: boolean
  firstVisit?: boolean
}

function App({ initial, initialNotice = null, initialProblemForAi = null, initialAiRoom = null, holdAutosave = false, firstVisit = false }: AppProps) {
  const { state, dispatch, undo, redo, canUndo, canRedo } = useEditor(() => initial ?? initialEditorState())
  const [{ notice, problemForAi }, setMessage] = useState({ notice: initialNotice, problemForAi: initialProblemForAi })
  const setNotice = useCallback((text: string | null, forAi: string | null = null) => setMessage({ notice: text, problemForAi: forAi }), [])
  const [aiRoom, setAiRoom] = useState(initialAiRoom)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [usingAi, setUsingAi] = useState(false)
  const [choosingPlan, setChoosingPlan] = useState(false)
  const [onboarding, setOnboarding] = useState(firstVisit)
  const phone = useMediaQuery(PHONE_QUERY)
  const [sheetOpen, setSheetOpen] = useState(false)
  const appHeading = useRef<HTMLHeadingElement>(null)
  const wasOnboarding = useRef(firstVisit)

  useEffect(() => {
    if (wasOnboarding.current && !onboarding) {
      appHeading.current?.focus()
    }
    wasOnboarding.current = onboarding
  }, [onboarding])

  useEffect(() => {
    window.deskPlanner = {
      load: (spec) =>
        import('./state/pageApi').then((m) =>
          m.loadRoom(spec, ({ layout, person, power }) => {
            setOnboarding(false)
            setNotice(null)
            setAiRoom(layout)
            dispatch({ type: 'replacePlan', layout, person, power, compare: null })
          }),
        ),
    }
    return () => {
      delete window.deskPlanner
    }
  }, [dispatch, setNotice])

  const choosePreset = (id: Preset['id']): void => {
    flushSync(() => {
      setChoosingPlan(false)
      setOnboarding(false)
    })
    appHeading.current?.focus()
    setAiRoom(null)
    const layout = presetById(id).layout()
    if (id === 'small-office-after') {
      dispatch({ type: 'replacePlan', layout, compareWith: presetById('small-office-before').layout() })
    } else {
      dispatch({ type: 'replacePlan', layout })
    }
  }

  const finishOnboarding = (answers: OnboardingAnswers): void => {
    setOnboarding(false)
    setAiRoom(null)
    dispatch({ type: 'replacePlan', ...planFromAnswers(answers) })
  }
  const storageFailed = useRef(false)
  const heldPlan = useRef(holdAutosave && initial ? JSON.stringify(toPersisted(initial)) : null)

  useEffect(() => {
    if (onboarding) {
      return
    }
    const timer = setTimeout(() => {
      const json = JSON.stringify(toPersisted(state))
      if (json === heldPlan.current) {
        return
      }
      heldPlan.current = null
      try {
        window.localStorage.setItem(STORAGE_KEY, json)
        if (aiRoom === null) {
          window.localStorage.removeItem(AI_ROOM_KEY)
        } else {
          window.localStorage.setItem(AI_ROOM_KEY, JSON.stringify({ ...toPersisted(state), layout: aiRoom, compare: null }))
        }
      } catch {
        if (!storageFailed.current) {
          storageFailed.current = true
          setNotice(STORAGE_FAILED_NOTICE)
        }
      }
    }, AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [state, onboarding, aiRoom, setNotice])

  const share = (): void => {
    setShareUrl(null)
    setSharing(true)
    encodeShare(toPersisted(state)).then(
      (token) => {
        const { origin, pathname, search } = window.location
        setShareUrl(`${origin}${pathname}${search}${shareHash(token)}`)
      },
      () => {
        setSharing(false)
        setNotice("A share link can't be made in this browser, so save a file instead.")
      },
    )
  }

  const saveFile = (): void => {
    const json = JSON.stringify(toPersisted(state), null, 2)
    download(new Blob([json], { type: 'application/json' }), fileName(state.layout.name, 'json'))
  }

  const openFile = async (file: File): Promise<void> => {
    const parsed = parseFile(await file.text())
    if (parsed.ok) {
      const { layout, person, power, compare } = parsed.state
      dispatch({ type: 'replacePlan', layout, person, power, compare })
      setAiRoom(null)
      setNotice(null)
    } else {
      setNotice("That file isn't a Desk Planner plan.")
    }
  }
  const scene = useMemo(() => resolveScene(state.layout, state.person), [state.layout, state.person])
  const checks = useMemo(() => runChecks(scene, state.power), [scene, state.power])
  const brief = (): Promise<string> => import('./ui/aiBrief').then((m) => m.aiBrief(state.layout, checks, window.location.origin, aiRoom))
  /** Copies in one tap; where the browser refuses, the dialog offers the text to copy by hand. */
  const copyForAi = async (): Promise<boolean> => {
    try {
      await copyText(brief())
      return true
    } catch {
      setUsingAi(true)
      return false
    }
  }

  const { compare, person } = state
  const ghost = useMemo(() => {
    if (!compare?.ghost) {
      return undefined
    }
    return { scene: resolveScene(compare.other, person), name: compare.other.name }
  }, [compare, person])
  const description = useMemo(() => describeLayout(scene, checks, state.units), [scene, checks, state.units])
  const [view, setView] = useState<SheetView>('plan')
  const [pickedWall, setWall] = useState<Wall>('back')
  const walls = roomWalls(state.layout.room)
  const wall = walls.some((w) => w.id === pickedWall) ? pickedWall : walls[0]!.id
  const drawing = { plan: 'plan view', elevation: `${wallNoun(wallName(state.layout.room, wall))} elevation`, '3d': '3D view' }[view]
  const drawingRef = useRef<HTMLDivElement>(null)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    const before = (): void => flushSync(() => setPrinting(true))
    const after = (): void => setPrinting(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])

  const elevation = useElevationModule()
  useEffect(() => {
    if (view === 'elevation') {
      void loadElevation()
      return undefined
    }
    const preload = (): void => {
      loadElevation().catch(() => undefined)
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload)
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(preload, IDLE_PRELOAD_MS)
    return () => window.clearTimeout(id)
  }, [view])

  const print = (): void => {
    const go = (): void => {
      flushSync(() => setPrinting(true))
      window.print()
    }
    if (elevation) {
      go()
      return
    }
    void loadElevation()
      .catch(() => undefined)
      .then(go)
  }

  const exportDrawing = async (format: 'svg' | 'png'): Promise<void> => {
    const svg = drawingRef.current?.querySelector('svg')
    if (!svg) {
      return
    }
    const text = serializeSvg(svg)
    const name = fileName(`${state.layout.name} ${view === 'plan' ? 'plan' : wallName(state.layout.room, wall)}`, format)
    if (format === 'svg') {
      download(new Blob([text], { type: 'image/svg+xml' }), name)
      return
    }
    try {
      download(await svgToPng(text, svg.clientWidth || viewBoxSize(svg).width), name)
    } catch {
      setNotice("The PNG couldn't be made in this browser, so export an SVG instead.")
    }
  }

  if (onboarding) {
    return (
      <div className="app">
        <StatusMessage notice={notice} onDismiss={() => setNotice(null)} />
        <Onboarding
          units={state.units}
          onUnits={(units) => dispatch({ type: 'setUnits', units })}
          onFinish={finishOnboarding}
          onDemo={() => choosePreset('small-office-after')}
          onSkip={() => setOnboarding(false)}
        />
      </div>
    )
  }

  return (
    <div className={phone ? 'app has-sheet' : 'app'}>
      <header className="app-header">
        <h1 ref={appHeading} tabIndex={-1}>
          Desk Planner
        </h1>
        <AgentLink />
        <Toolbar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onNewPlan={() => setChoosingPlan(true)}
          onShare={share}
          onUseAi={() => setUsingAi(true)}
          onSaveFile={saveFile}
          onOpenFile={(file) => void openFile(file)}
          canExport={view !== '3d'}
          onExport={(format) => void exportDrawing(format)}
          onPrint={print}
          compact={phone}
        />
      </header>
      <StatusMessage notice={notice} problemForAi={problemForAi} onDismiss={() => setNotice(null)} />
      <main className="workspace">
        <InsertRail state={state} dispatch={dispatch} preferWall={view === 'elevation' ? wall : null} orientation={phone ? 'horizontal' : 'vertical'} />
        <div className="sheet">
          <ViewTabs view={view} onChange={setView} />
          <div className="paper">
            <div ref={drawingRef} className="sheet-drawing" role="tabpanel" id={panelId(view)} aria-labelledby={tabId(view)}>
              {view === 'plan' && <PlanView scene={scene} checks={checks} state={state} dispatch={dispatch} description={description.join(' ')} ghost={ghost} />}
              {view === 'elevation' &&
                (elevation ? (
                  <elevation.ElevationView scene={scene} checks={checks} wall={wall} onWall={setWall} units={state.units} />
                ) : (
                  <p className="sheet-loading">Loading the wall elevations…</p>
                ))}
              {view === '3d' && <ThreeTab scene={scene} checks={checks} units={state.units} description={description.join(' ')} />}
            </div>
            <TitleBlock layout={state.layout} checks={checks} units={state.units} drawing={drawing} />
          </div>
          <p className="sheet-hint">Drag furniture on the plan, or select it and use the arrow keys. Shift moves 10 cm, R turns 90° and Shift+R 15°.</p>
          <details className="as-text">
            <summary>Layout as text</summary>
            <ul>
              {description.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </details>
        </div>
        <Panel state={state} checks={checks} dispatch={dispatch} sheet={phone ? { open: sheetOpen, onToggle: () => setSheetOpen(!sheetOpen), onCopyForAi: copyForAi } : undefined} />
      </main>
      {sharing && <ShareDialog url={shareUrl} onClose={() => setSharing(false)} />}
      {usingAi && (
        <AiDialog
          brief={brief}
          onOpen={({ layout, person, power }, ignored) => {
            dispatch({ type: 'replacePlan', layout, person, power, compare: null })
            setAiRoom(layout)
            setNotice(ignoredNotice(ignored), ignored.length === 0 ? null : ignoredForAi(ignored))
          }}
          onClose={() => setUsingAi(false)}
        />
      )}
      {choosingPlan && (
        <NewPlanDialog
          onClose={() => setChoosingPlan(false)}
          onChoose={choosePreset}
          onSetUp={() => {
            setChoosingPlan(false)
            setOnboarding(true)
          }}
        />
      )}
      {printing && <PrintSheet scene={scene} checks={checks} units={state.units} layout={state.layout} />}
    </div>
  )
}

export default App
