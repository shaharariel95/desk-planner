import { useRef, type KeyboardEvent } from 'react'
import { panelId, tabId, type SheetView } from './sheetView'

const TABS: { view: SheetView; label: string }[] = [
  { view: 'plan', label: 'Plan' },
  { view: 'elevation', label: 'Wall elevations' },
  { view: '3d', label: '3D' },
]

export function ViewTabs({ view, onChange }: { view: SheetView; onChange: (view: SheetView) => void }) {
  const refs = useRef(new Map<SheetView, HTMLButtonElement>())

  const move = (to: number): void => {
    const next = TABS[(to + TABS.length) % TABS.length]
    if (next) {
      onChange(next.view)
      refs.current.get(next.view)?.focus()
    }
  }

  const onKeyDown = (e: KeyboardEvent, index: number): void => {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 }[e.key]
    if (target === undefined) {
      return
    }
    e.preventDefault()
    move(target)
  }

  return (
    <div role="tablist" aria-label="Drawing" className="view-tabs">
      {TABS.map((t, i) => {
        const selected = t.view === view
        return (
          <button
            key={t.view}
            ref={(el) => {
              if (el) {
                refs.current.set(t.view, el)
              }
            }}
            type="button"
            role="tab"
            id={tabId(t.view)}
            aria-selected={selected}
            aria-controls={selected ? panelId(t.view) : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.view)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}
