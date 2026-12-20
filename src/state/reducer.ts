import { createItem } from '../data/furniture'
import { nextAngle, normaliseAngle } from '../domain/geometry/angle'
import { turnedBounds } from '../domain/geometry/shape'
import { POWER_PRESETS, defaultPerson, defaultPower, defaultWorkstation } from '../data/workstation'
import {
  blankLayout,
  type Desk,
  type FurnitureItem,
  type Layout,
  type Opening,
  type Room,
  type Rotation,
  type Wall,
  type WallFeature,
  type Workstation,
} from '../domain/model'
import { isRectangle, rectRoom, roomBounds, wallLength } from '../domain/walls'
import { workstationSize } from '../domain/workstation'
import type { Action, EditorState } from './actions'

const MIN_SIZE = 1

function atLeast(value: number | undefined): number | undefined {
  if (value === undefined) {
    return undefined
  }
  return Math.max(MIN_SIZE, value)
}

function clampSizes<T extends object>(patch: T, keys: (keyof T & string)[]): T {
  const out = { ...patch } as Record<string, unknown>
  for (const key of keys) {
    if (typeof out[key] === 'number') {
      out[key] = atLeast(out[key] as number)
    }
  }
  return out as T
}

/** Keeps a rectangle's corner ids and names, and its first corner where it is. */
function resizeRect(room: Room, width: number | undefined, depth: number | undefined): Room {
  if ((width === undefined && depth === undefined) || !isRectangle(room)) {
    return room
  }
  const bounds = roomBounds(room)
  const shape = rectRoom(width ?? bounds.w, depth ?? bounds.d, room.height).corners
  const [first] = room.corners
  const corners = room.corners.map((c, i) => ({ ...c, x: first!.x + shape[i]!.x, y: first!.y + shape[i]!.y }))
  return { ...room, corners }
}

function fitToWall<T extends { wall: Wall; offset: number; width: number }>(room: Layout['room'], o: T): T {
  const length = wallLength(room, o.wall)
  const width = Math.min(o.width, length)
  const offset = Math.min(Math.max(0, o.offset), length - width)
  return width === o.width && offset === o.offset ? o : { ...o, width, offset }
}

function fitOpenings(layout: Layout): Layout {
  return {
    ...layout,
    openings: layout.openings.map((o) => fitToWall(layout.room, o)),
    wallFeatures: layout.wallFeatures.map((f) => fitToWall(layout.room, f)),
  }
}

function clampFeature(f: WallFeature): WallFeature {
  return { ...clampSizes(f, ['width', 'height', 'protrusion']), z: Math.max(0, f.z) }
}

export function initialEditorState(): EditorState {
  return {
    layout: blankLayout(),
    selectedId: null,
    units: 'cm',
    snap: { grid: 5, edges: true },
    person: defaultPerson(),
    power: defaultPower(),
    compare: null,
  }
}

const MAX_PER_WORKSTATION = 4

function clampDesk(desk: Desk): Desk {
  const height =
    typeof desk.height === 'number'
      ? Math.max(MIN_SIZE, desk.height)
      : { min: Math.max(MIN_SIZE, desk.height.min), max: Math.max(MIN_SIZE, desk.height.max) }
  return {
    ...clampSizes(desk, ['width', 'depth', 'thickness']),
    height,
    legs: clampSizes(desk.legs, ['width', 'depth']),
    ...(desk.wing ? { wing: clampSizes(desk.wing, ['length', 'depth']) } : {}),
  }
}

function mapWorkstation(layout: Layout, id: string, fn: (ws: Workstation) => Workstation): Layout {
  return { ...layout, workstations: layout.workstations.map((ws) => (ws.id === id ? fn(ws) : ws)) }
}

function turnWorkstation(ws: Workstation, rotation: Rotation): Workstation {
  const size = workstationSize(ws)
  const before = turnedBounds(size.w, size.d, ws.placement.rotation)
  const after = turnedBounds(size.w, size.d, rotation)
  const cx = ws.placement.x + before.w / 2
  const cy = ws.placement.y + before.d / 2
  return { ...ws, placement: { rotation, x: cx - after.w / 2, y: cy - after.d / 2 } }
}

function withPart<K extends 'monitors' | 'computers' | 'underDesk'>(
  ws: Workstation,
  key: K,
  fn: (parts: Workstation[K]) => Workstation[K],
): Workstation {
  return { ...ws, [key]: fn(ws[key]) }
}

function mapItem(layout: Layout, id: string, fn: (item: FurnitureItem) => FurnitureItem): Layout {
  return { ...layout, items: layout.items.map((item) => (item.id === id ? fn(item) : item)) }
}

function turn(item: FurnitureItem, rotation: Rotation): FurnitureItem {
  const before = turnedBounds(item.w, item.d, item.rotation)
  const after = turnedBounds(item.w, item.d, rotation)
  const cx = item.x + before.w / 2
  const cy = item.y + before.d / 2
  return { ...item, rotation, x: cx - after.w / 2, y: cy - after.d / 2 }
}

export function layoutHas(layout: Layout, id: string): boolean {
  return [...layout.items, ...layout.workstations, ...layout.openings, ...layout.wallFeatures].some((e) => e.id === id)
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
      return { ...state, layout: mapItem(layout, action.id, (item) => turn(item, nextAngle(item.rotation, action.step))) }
    case 'turnItem':
      return { ...state, layout: mapItem(layout, action.id, (item) => turn(item, normaliseAngle(action.rotation))) }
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
      const { width, depth, ...rest } = clampSizes(action.patch, ['width', 'depth', 'height'])
      const room = resizeRect({ ...layout.room, ...rest }, width, depth)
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
    case 'addWallFeature':
      return { ...state, layout: fitOpenings({ ...layout, wallFeatures: [...layout.wallFeatures, clampFeature(action.feature)] }) }
    case 'updateWallFeature': {
      const wallFeatures = layout.wallFeatures.map((f) => (f.id === action.id ? clampFeature({ ...f, ...action.patch }) : f))
      return { ...state, layout: fitOpenings({ ...layout, wallFeatures }) }
    }
    case 'removeWallFeature':
      return {
        ...state,
        layout: { ...layout, wallFeatures: layout.wallFeatures.filter((f) => f.id !== action.id) },
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      }
    case 'select':
      return { ...state, selectedId: action.id }
    case 'setUnits':
      return { ...state, units: action.units }
    case 'setSnap':
      return { ...state, snap: { ...state.snap, ...action.patch } }
    case 'addWorkstation': {
      const ws = defaultWorkstation(crypto.randomUUID(), action.at)
      return { ...state, layout: { ...layout, workstations: [...layout.workstations, ws] }, selectedId: ws.id }
    }
    case 'moveWorkstation':
      return {
        ...state,
        layout: mapWorkstation(layout, action.id, (ws) => ({ ...ws, placement: { ...ws.placement, x: action.x, y: action.y } })),
      }
    case 'nudgeWorkstation':
      return {
        ...state,
        layout: mapWorkstation(layout, action.id, (ws) => ({
          ...ws,
          placement: { ...ws.placement, x: ws.placement.x + action.dx, y: ws.placement.y + action.dy },
        })),
      }
    case 'rotateWorkstation':
      return {
        ...state,
        layout: mapWorkstation(layout, action.id, (ws) => turnWorkstation(ws, nextAngle(ws.placement.rotation, action.step))),
      }
    case 'turnWorkstation':
      return { ...state, layout: mapWorkstation(layout, action.id, (ws) => turnWorkstation(ws, normaliseAngle(action.rotation))) }
    case 'updateWorkstation': {
      const { desk, chair } = action.patch
      const patch = {
        ...action.patch,
        ...(desk ? { desk: clampDesk(desk) } : {}),
        ...(chair ? { chair: clampSizes(chair, ['w', 'd', 'seatHeight']) } : {}),
      }
      return { ...state, layout: mapWorkstation(layout, action.id, (ws) => ({ ...ws, ...patch })) }
    }
    case 'removeWorkstation':
      return {
        ...state,
        layout: { ...layout, workstations: layout.workstations.filter((ws) => ws.id !== action.id) },
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      }
    case 'addMonitor':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) =>
          withPart(ws, 'monitors', (list) => (list.length >= MAX_PER_WORKSTATION ? list : [...list, action.monitor])),
        ),
      }
    case 'updateMonitor':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) =>
          withPart(ws, 'monitors', (list) => list.map((m) => (m.id === action.id ? { ...m, ...action.patch } : m))),
        ),
      }
    case 'removeMonitor':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) => withPart(ws, 'monitors', (list) => list.filter((m) => m.id !== action.id))),
      }
    case 'addComputer':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) =>
          withPart(ws, 'computers', (list) =>
            list.length >= MAX_PER_WORKSTATION ? list : [...list, clampSizes(action.computer, ['w', 'd', 'h'])],
          ),
        ),
      }
    case 'updateComputer':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) =>
          withPart(ws, 'computers', (list) =>
            list.map((c) => (c.id === action.id ? { ...c, ...clampSizes(action.patch, ['w', 'd', 'h']) } : c)),
          ),
        ),
      }
    case 'removeComputer':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) => withPart(ws, 'computers', (list) => list.filter((c) => c.id !== action.id))),
      }
    case 'addUnderDesk':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) =>
          withPart(ws, 'underDesk', (list) => [...list, clampSizes(action.unit, ['w', 'd', 'h'])]),
        ),
      }
    case 'updateUnderDesk':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) =>
          withPart(ws, 'underDesk', (list) =>
            list.map((u) => (u.id === action.id ? { ...u, ...clampSizes(action.patch, ['w', 'd', 'h']) } : u)),
          ),
        ),
      }
    case 'removeUnderDesk':
      return {
        ...state,
        layout: mapWorkstation(layout, action.workstationId, (ws) => withPart(ws, 'underDesk', (list) => list.filter((u) => u.id !== action.id))),
      }
    case 'updatePerson':
      return { ...state, person: { ...state.person, ...clampSizes(action.patch, ['stature', 'seatHeight']) } }
    case 'setPower': {
      const preset = action.patch.preset ?? state.power.preset
      const ratingW = preset === 'custom' ? Math.max(1, action.patch.ratingW ?? state.power.ratingW) : POWER_PRESETS[preset]
      return { ...state, power: { preset, ratingW } }
    }
    case 'startCompare':
      if (state.compare) {
        return state
      }
      return {
        ...state,
        layout: { ...layout, name: 'After' },
        compare: { other: { ...layout, name: 'Before' }, ghost: true, originalName: layout.name, showingBefore: false },
      }
    case 'switchLayout': {
      if (!state.compare) {
        return state
      }
      const next = state.compare.other
      const keep = state.selectedId !== null && layoutHas(next, state.selectedId)
      const compare = { ...state.compare, other: layout, showingBefore: !state.compare.showingBefore }
      return { ...state, layout: next, compare, selectedId: keep ? state.selectedId : null }
    }
    case 'endCompare':
      if (!state.compare) {
        return state
      }
      if (layout.name === 'After' || layout.name === 'Before') {
        return { ...state, layout: { ...layout, name: state.compare.originalName }, compare: null }
      }
      return { ...state, compare: null }
    case 'setGhost':
      if (!state.compare) {
        return state
      }
      return { ...state, compare: { ...state.compare, ghost: action.on } }
    case 'renameLayout': {
      const name = action.name.trim()
      if (name === '') {
        return state
      }
      return { ...state, layout: { ...layout, name } }
    }
    case 'replacePlan': {
      const other = action.compareWith
      const fresh = other ? { other, ghost: true, originalName: action.layout.name, showingBefore: false } : null
      const compare = action.compare ?? fresh
      return {
        ...state,
        layout: fitOpenings(action.layout),
        person: action.person ?? state.person,
        power: action.power ?? state.power,
        selectedId: null,
        compare: compare && { ...compare, other: fitOpenings(compare.other) },
      }
    }
  }
}
