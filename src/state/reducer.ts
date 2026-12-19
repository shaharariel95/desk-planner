import { createItem } from '../data/furniture'
import { rotatedFootprint } from '../domain/geometry/box'
import { blankLayout, type FurnitureItem, type Layout, type Opening, type Rotation } from '../domain/model'
import { wallLength } from '../domain/walls'
import type { Action, EditorState } from './actions'

const MIN_SIZE = 1

function atLeast(value: number | undefined): number | undefined {
  if (value === undefined) {
    return undefined
  }
  return Math.max(MIN_SIZE, value)
}

function clampSizes<T extends Record<string, unknown>>(patch: T, keys: string[]): T {
  const out: Record<string, unknown> = { ...patch }
  for (const key of keys) {
    if (typeof out[key] === 'number') {
      out[key] = atLeast(out[key] as number)
    }
  }
  return out as T
}

function fitOpenings(layout: Layout): Layout {
  const openings = layout.openings.map((o) => {
    const length = wallLength(layout.room, o.wall)
    const width = Math.min(o.width, length)
    const offset = Math.min(Math.max(0, o.offset), length - width)
    return width === o.width && offset === o.offset ? o : { ...o, width, offset }
  })
  return { ...layout, openings }
}

export function initialEditorState(): EditorState {
  return { layout: blankLayout(), selectedId: null, units: 'cm', snap: { grid: 5, edges: true } }
}

function mapItem(layout: Layout, id: string, fn: (item: FurnitureItem) => FurnitureItem): Layout {
  return { ...layout, items: layout.items.map((item) => (item.id === id ? fn(item) : item)) }
}

function rotate(item: FurnitureItem): FurnitureItem {
  const before = rotatedFootprint(item.w, item.d, item.rotation)
  const rotation = ((item.rotation + 90) % 360) as Rotation
  const after = rotatedFootprint(item.w, item.d, rotation)
  const cx = item.x + before.w / 2
  const cy = item.y + before.d / 2
  return { ...item, rotation, x: cx - after.w / 2, y: cy - after.d / 2 }
}

export function reducer(state: EditorState, action: Action): EditorState {
  const { layout } = state
  switch (action.type) {
    case 'addItem': {
      const item = createItem(action.kind, action.at, crypto.randomUUID())
      return { ...state, layout: { ...layout, items: [...layout.items, item] }, selectedId: item.id }
    }
    case 'moveItem':
      return { ...state, layout: mapItem(layout, action.id, (i) => ({ ...i, x: action.x, y: action.y })) }
    case 'nudgeItem':
      return { ...state, layout: mapItem(layout, action.id, (i) => ({ ...i, x: i.x + action.dx, y: i.y + action.dy })) }
    case 'rotateItem':
      return { ...state, layout: mapItem(layout, action.id, rotate) }
    case 'updateItem': {
      const patch = clampSizes(action.patch, ['w', 'd', 'h'])
      return { ...state, layout: mapItem(layout, action.id, (i) => ({ ...i, ...patch })) }
    }
    case 'removeItem':
      return {
        ...state,
        layout: { ...layout, items: layout.items.filter((i) => i.id !== action.id) },
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      }
    case 'updateRoom': {
      const room = { ...layout.room, ...clampSizes(action.patch, ['width', 'depth', 'height']) }
      return { ...state, layout: fitOpenings({ ...layout, room }) }
    }
    case 'addOpening':
      return { ...state, layout: fitOpenings({ ...layout, openings: [...layout.openings, action.opening] }) }
    case 'updateOpening': {
      const patch = clampSizes(action.patch, ['width', 'height'])
      const openings = layout.openings.map((o) => (o.id === action.id ? ({ ...o, ...patch } as Opening) : o))
      return { ...state, layout: fitOpenings({ ...layout, openings }) }
    }
    case 'removeOpening':
      return {
        ...state,
        layout: { ...layout, openings: layout.openings.filter((o) => o.id !== action.id) },
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      }
    case 'select':
      return { ...state, selectedId: action.id }
    case 'setUnits':
      return { ...state, units: action.units }
    case 'setSnap':
      return { ...state, snap: { ...state.snap, ...action.patch } }
  }
}
