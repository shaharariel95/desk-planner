import type { Action, EditorState } from './actions'
import { layoutHas, reducer } from './reducer'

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

const VIEW_ACTIONS: ReadonlySet<Action['type']> = new Set(['select', 'selectWall', 'setSnap', 'setUnits', 'setGhost', 'setEditingRoom'])

/** Merge keys of live drags: edits of one drag merge however long it pauses. */
const GESTURE_PREFIXES = ['turn:', 'corner:', 'slide:', 'wall:']

export function initialHistory(state: EditorState): History {
  return { past: [], present: state, future: [], lastKey: null, lastAt: 0 }
}

function mergeKey(action: Action): string | null {
  if (action.type === 'turnItem' || action.type === 'turnWorkstation') {
    return action.gesture === undefined ? null : `turn:${action.id}:${action.gesture}`
  }
  if (action.type === 'moveCorner') {
    return action.gesture === undefined ? null : `corner:${action.id}:${action.gesture}`
  }
  if (action.type === 'slideMount') {
    return action.gesture === undefined ? `slideMount|${action.id}` : `slide:${action.id}:${action.gesture}`
  }
  if (action.type === 'moveWall') {
    return action.gesture === undefined ? `moveWall|${action.wall}` : `wall:${action.wall}:${action.gesture}`
  }
  if (action.type === 'setWallLength' || action.type === 'setCornerAngle') {
    return `${action.type}|${action.wall}`
  }
  const mergeable =
    action.type.startsWith('update') || action.type.startsWith('nudge') || action.type === 'setPower' || action.type === 'renameLayout'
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

function restore(snapshot: EditorState, current: EditorState): EditorState {
  const keep = current.selectedId !== null && layoutHas(snapshot.layout, current.selectedId)
  const keepWall = snapshot.layout.room.corners.some((c) => c.id === current.selectedWall)
  const compare = snapshot.compare && current.compare ? { ...snapshot.compare, ghost: current.compare.ghost } : snapshot.compare
  return {
    ...snapshot,
    units: current.units,
    snap: current.snap,
    editingRoom: current.editingRoom,
    compare,
    selectedId: keep ? current.selectedId : null,
    selectedWall: keepWall ? current.selectedWall : null,
  }
}

function applyEdit(h: History, action: Action, at: number): History {
  if (action.type === 'cancelGesture') {
    const before = h.past.at(-1)
    if (!before || !h.lastKey?.endsWith(`:${action.gesture}`)) {
      return h
    }
    return { past: h.past.slice(0, -1), present: restore(before, h.present), future: [], lastKey: null, lastAt: at }
  }
  const next = reducer(h.present, action)
  if (next === h.present || JSON.stringify(next) === JSON.stringify(h.present)) {
    return h
  }
  if (VIEW_ACTIONS.has(action.type)) {
    return { ...h, present: next }
  }
  const key = mergeKey(action)
  const gesture = key !== null && GESTURE_PREFIXES.some((p) => key.startsWith(p))
  if (key !== null && key === h.lastKey && (gesture || at - h.lastAt <= MERGE_WINDOW_MS)) {
    const before = h.past.at(-1)
    if (gesture && before && JSON.stringify(next.layout) === JSON.stringify(before.layout)) {
      return { past: h.past.slice(0, -1), present: next, future: [], lastKey: null, lastAt: at }
    }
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
  }
}
