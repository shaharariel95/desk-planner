import type { Layout } from '../domain/model'
import type { Action, EditorState } from './actions'
import { reducer } from './reducer'

export const HISTORY_LIMIT = 100
export const MERGE_WINDOW_MS = 1000

export interface History {
  past: EditorState[]
  present: EditorState
  future: EditorState[]
  lastKey: string | null
  lastAt: number
}

export type HistoryAction =
  | { type: 'edit'; action: Action; at: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'load'; state: EditorState }

const VIEW_ACTIONS: ReadonlySet<Action['type']> = new Set(['select', 'setSnap', 'setUnits'])

export function initialHistory(state: EditorState): History {
  return { past: [], present: state, future: [], lastKey: null, lastAt: 0 }
}

function mergeKey(action: Action): string | null {
  const mergeable = action.type.startsWith('update') || action.type.startsWith('nudge') || action.type === 'setPower'
  if (!mergeable) {
    return null
  }
  const ids: (string | null)[] = 'workstationId' in action ? [action.workstationId] : []
  if ('id' in action) {
    ids.push(action.id)
  }
  const fields = 'patch' in action ? Object.keys(action.patch).sort() : []
  return [action.type, ...ids, ...fields].join('|')
}

function hasId(layout: Layout, id: string): boolean {
  return [...layout.items, ...layout.workstations, ...layout.openings, ...layout.wallFeatures].some((e) => e.id === id)
}

function restore(snapshot: EditorState, current: EditorState): EditorState {
  const keep = current.selectedId !== null && hasId(snapshot.layout, current.selectedId)
  return { ...snapshot, units: current.units, snap: current.snap, selectedId: keep ? current.selectedId : null }
}

function applyEdit(h: History, action: Action, at: number): History {
  const next = reducer(h.present, action)
  if (next === h.present || JSON.stringify(next) === JSON.stringify(h.present)) {
    return h
  }
  if (VIEW_ACTIONS.has(action.type)) {
    return { ...h, present: next }
  }
  const key = mergeKey(action)
  if (key !== null && key === h.lastKey && at - h.lastAt <= MERGE_WINDOW_MS) {
    return { ...h, present: next, future: [], lastAt: at }
  }
  return {
    past: [...h.past, h.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
    lastKey: key,
    lastAt: at,
  }
}

export function historyReducer(h: History, a: HistoryAction): History {
  switch (a.type) {
    case 'edit':
      return applyEdit(h, a.action, a.at)
    case 'undo': {
      const previous = h.past.at(-1)
      if (!previous) {
        return h
      }
      return { past: h.past.slice(0, -1), present: restore(previous, h.present), future: [h.present, ...h.future], lastKey: null, lastAt: 0 }
    }
    case 'redo': {
      const [next, ...rest] = h.future
      if (!next) {
        return h
      }
      return { past: [...h.past, h.present], present: restore(next, h.present), future: rest, lastKey: null, lastAt: 0 }
    }
    case 'load':
      return initialHistory(a.state)
  }
}
