import { useCallback, useReducer } from 'react'
import type { Action, EditorState } from './actions'
import { historyReducer, initialHistory } from './history'

export function useEditor(init: () => EditorState) {
  const [history, send] = useReducer(historyReducer, undefined, () => initialHistory(init()))
  const dispatch = useCallback((action: Action) => send({ type: 'edit', action, at: performance.now() }), [])
  const undo = useCallback(() => send({ type: 'undo' }), [])
  const redo = useCallback(() => send({ type: 'redo' }), [])
  const load = useCallback((state: EditorState) => send({ type: 'load', state }), [])
  return {
    state: history.present,
    dispatch,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    load,
  }
}
