import { useEffect, useId, useRef, useState } from 'react'

interface ToolbarProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onNewPlan: () => void
  onShare: () => void
  onUseAi: () => void
  onSaveFile: () => void
  onOpenFile: (file: File) => void
  canExport: boolean
  onExport: (format: 'svg' | 'png') => void
  onPrint: () => void
  compact?: boolean
}

const NO_EXPORT = 'Export is available for the plan and wall elevations.'

const TEXT_INPUT_TYPES = new Set(['text', 'number', 'search', 'email', 'url', 'tel', 'password'])

function isTextField(target: EventTarget | null): boolean {
  return (target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)) || target instanceof HTMLTextAreaElement
}

export function Toolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onNewPlan,
  onShare,
  onUseAi,
  onSaveFile,
  onOpenFile,
  canExport,
  onExport,
  onPrint,
  compact = false,
}: ToolbarProps) {
  const [moreOpen, setMoreOpen] = useState(false)
  const moreButton = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || isTextField(e.target)) {
        return
      }
      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault()
        onUndo()
      } else if ((key === 'z' && e.shiftKey) || (key === 'y' && e.ctrlKey)) {
        e.preventDefault()
        onRedo()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onUndo, onRedo])

  const newPlan = (
    <button type="button" className="quiet outlined" onClick={onNewPlan}>
      New plan
    </button>
  )
  const rest = (
    <>
      <button type="button" className="quiet" onClick={onSaveFile}>
        Save file
      </button>
      <label className="file-button">
        Open file
        <input
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (file) {
              onOpenFile(file)
            }
          }}
        />
      </label>
      <button type="button" className="quiet" onClick={() => onExport('svg')} disabled={!canExport} title={canExport ? undefined : NO_EXPORT}>
        Export SVG
      </button>
      <button type="button" className="quiet" onClick={() => onExport('png')} disabled={!canExport} title={canExport ? undefined : NO_EXPORT}>
        Export PNG
      </button>
      <button type="button" className="quiet" onClick={onPrint}>
        Print
      </button>
    </>
  )
  const useAi = (
    <button type="button" className="quiet" onClick={onUseAi}>
      Use with AI
    </button>
  )
  const closeMenu = (): void => {
    setMoreOpen(false)
    moreButton.current?.focus()
  }

  return (
    <div className="toolbar" role="group" aria-label="Plan actions">
      {!compact && newPlan}
      <span className="toolbar-spacer" />
      <div className="tool-group history" role="group" aria-label="History">
        <button type="button" className="icon" aria-label="Undo" title="Undo" onClick={onUndo} disabled={!canUndo} aria-keyshortcuts="Control+Z Meta+Z">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />
          </svg>
        </button>
        <button type="button" className="icon" aria-label="Redo" title="Redo" onClick={onRedo} disabled={!canRedo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3" />
          </svg>
        </button>
      </div>
      {!compact && (
        <div className="tool-group" role="group" aria-label="File">
          {rest}
        </div>
      )}
      {!compact && useAi}
      <button type="button" className="primary" onClick={onShare}>
        Share
      </button>
      {compact && (
        <>
          <button
            ref={moreButton}
            type="button"
            aria-haspopup="true"
            aria-expanded={moreOpen}
            aria-controls={menuId}
            onClick={() => setMoreOpen(!moreOpen)}
          >
            More
          </button>
          {moreOpen && (
            <div
              id={menuId}
              className="toolbar-more"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  closeMenu()
                }
              }}
              onClick={(e) => {
                if (e.target instanceof HTMLButtonElement) {
                  closeMenu()
                }
              }}
            >
              {newPlan}
              {rest}
              {useAi}
            </div>
          )}
        </>
      )}
    </div>
  )
}
