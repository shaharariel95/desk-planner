import { useEffect } from 'react'

interface ToolbarProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onNewPlan: () => void
  onShare: () => void
  onSaveFile: () => void
  onOpenFile: (file: File) => void
  canExport: boolean
  onExport: (format: 'svg' | 'png') => void
  onPrint: () => void
}

const NO_EXPORT = 'Export is available for the plan and wall elevations.'

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
}

export function Toolbar({ canUndo, canRedo, onUndo, onRedo, onNewPlan, onShare, onSaveFile, onOpenFile, canExport, onExport, onPrint }: ToolbarProps) {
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

  return (
    <div className="toolbar" role="group" aria-label="Plan actions">
      <button type="button" onClick={onUndo} disabled={!canUndo} aria-keyshortcuts="Control+Z Meta+Z">
        Undo
      </button>
      <button type="button" onClick={onRedo} disabled={!canRedo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y">
        Redo
      </button>
      <button type="button" onClick={onNewPlan}>
        New plan
      </button>
      <button type="button" onClick={onShare}>
        Share
      </button>
      <button type="button" onClick={onSaveFile}>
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
      <button type="button" onClick={() => onExport('svg')} disabled={!canExport} title={canExport ? undefined : NO_EXPORT}>
        Export SVG
      </button>
      <button type="button" onClick={() => onExport('png')} disabled={!canExport} title={canExport ? undefined : NO_EXPORT}>
        Export PNG
      </button>
      <button type="button" onClick={onPrint}>
        Print
      </button>
    </div>
  )
}
