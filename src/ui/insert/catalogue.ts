import { DEFAULT_WALL_ITEM_Z, FURNITURE_LIBRARY, type FurnitureTemplate } from '../../data/furniture'
import { MAX_MONITORS, MONITORS } from '../../data/monitors'
import { defaultWorkstation } from '../../data/workstation'
import { interiorPoint } from '../../domain/geometry/polygon'
import type { Computer, Opening, Room, Vec2, Wall, WallFeature, Workstation } from '../../domain/model'
import { CORNER_GAP, findWallSpot, freeWallSpot } from '../../domain/placement'
import { formatLength } from '../../domain/units'
import { isRectangle, roomBounds, wallRefOf } from '../../domain/walls'
import type { Action, EditorState } from '../../state/actions'
import { neighbourRef } from '../wallOptions'

export interface InsertContext {
  state: EditorState
  preferWall: Wall | null
}

export type InsertResult = { ok: true; action: Action; announce: string } | { ok: false; reason: string }

export interface InsertEntry {
  id: string
  label: string
  /** The two figures the menu shows: width by depth for floor things, width by height for wall things. */
  size(room: Room): { w: number; h: number } | null
  build(ctx: InsertContext): InsertResult
}

export interface InsertGroup {
  id: 'furniture' | 'openings' | 'services' | 'wall' | 'desk'
  label: string
  entries: InsertEntry[]
}

const MAX_COMPUTERS = 4
const DEFAULT_DESK = defaultWorkstation('', { x: 0, y: 0 }).desk
const SELECTED = "It's selected, so you can drag it or use the arrow keys."

/** A rectangle's workstation goes against the middle of the back wall; any other shape's, around a point on its floor. */
export function workstationSpot(room: Room): Vec2 {
  if (isRectangle(room)) {
    const b = roomBounds(room)
    return { x: Math.max(b.x, Math.round(b.x + b.w / 2 - DEFAULT_DESK.width / 2)), y: b.y }
  }
  const p = interiorPoint(room)
  return { x: Math.round(p.x - DEFAULT_DESK.width / 2), y: Math.round(p.y - DEFAULT_DESK.depth / 2) }
}

function placedOn({ state }: InsertContext, label: string, wall: Wall, offset: number): string {
  const { room } = state.layout
  return `Added ${label} on ${wallRefOf(room, wall)}, ${formatLength(offset, state.units)} from the corner with ${neighbourRef(room, wall, 'start')}.`
}

function furniture(t: FurnitureTemplate): InsertEntry {
  return {
    id: t.kind,
    label: t.label,
    size: () => ({ w: t.w, h: t.layer === 'wall' ? t.h : t.d }),
    build: (ctx) => {
      const { layout } = ctx.state
      const centre = interiorPoint(layout.room)
      const at = { x: Math.round(centre.x - t.w / 2), y: Math.round(centre.y - t.d / 2) }
      if (t.layer !== 'wall') {
        return { ok: true, action: { type: 'addItem', kind: t.kind, at }, announce: `Added ${t.label}. ${SELECTED}` }
      }
      const mount = freeWallSpot(layout, t.w, 'wall-item', ctx.preferWall, { z: DEFAULT_WALL_ITEM_Z, h: t.h, depth: t.d })
      return { ok: true, action: { type: 'addItem', kind: t.kind, at, mount }, announce: `Added ${t.label}. ${SELECTED}` }
    },
  }
}

type ShapeOf<O> = O extends Opening ? Omit<O, 'id' | 'wall' | 'offset'> : never
type OpeningShape = ShapeOf<Opening>

function opening(id: string, label: string, shape: OpeningShape): InsertEntry {
  return {
    id,
    label,
    size: () => ({ w: shape.width, h: shape.height }),
    build: (ctx) => {
      const spot = findWallSpot(ctx.state.layout, shape.width, 'opening', ctx.preferWall)
      if (!spot) {
        const width = formatLength(shape.width, ctx.state.units)
        const gap = formatLength(CORNER_GAP, ctx.state.units)
        return { ok: false, reason: `No wall has a free ${width} for a ${label.toLowerCase()}, ${gap} clear of the corners and of anything else on it. Move something on a wall, or lengthen one.` }
      }
      const { wall, offset } = spot
      const made = { ...shape, id: crypto.randomUUID(), wall, offset } as Opening
      return { ok: true, action: { type: 'addOpening', opening: made }, announce: placedOn(ctx, label, wall, offset) }
    },
  }
}

type FeatureShape = Omit<WallFeature, 'id' | 'wall' | 'offset' | 'height'> & { height: (room: Room) => number }

function feature(label: string, shape: FeatureShape): InsertEntry {
  return {
    id: shape.kind,
    label,
    size: (room) => ({ w: shape.width, h: shape.height(room) }),
    build: (ctx) => {
      const { layout } = ctx.state
      const height = shape.height(layout.room)
      const band = { z: shape.z, h: height, depth: shape.protrusion }
      const { wall, offset } = freeWallSpot(layout, shape.width, 'feature', ctx.preferWall, band)
      const made: WallFeature = { ...shape, id: crypto.randomUUID(), wall, offset, height }
      return { ok: true, action: { type: 'addWallFeature', feature: made }, announce: placedOn(ctx, label, wall, offset) }
    },
  }
}

function targetWorkstation(state: EditorState): Workstation | string {
  const { workstations } = state.layout
  const selected = workstations.find((ws) => ws.id === state.selectedId)
  if (selected) {
    return selected
  }
  if (workstations.length === 1) {
    return workstations[0]!
  }
  return workstations.length === 0 ? 'Add a workstation first.' : 'Select a workstation first.'
}

function monitor(): InsertEntry {
  return {
    id: 'monitor',
    label: 'Monitor',
    size: () => null,
    build: ({ state }) => {
      const ws = targetWorkstation(state)
      if (typeof ws === 'string') {
        return { ok: false, reason: ws }
      }
      if (ws.monitors.length >= MAX_MONITORS) {
        return { ok: false, reason: `This workstation has ${MAX_MONITORS} monitors, the most it takes.` }
      }
      const spec = MONITORS[0]!
      const made = { id: crypto.randomUUID(), catalogueId: spec.id, mount: 'stand' as const, orientation: 'landscape' as const }
      return { ok: true, action: { type: 'addMonitor', workstationId: ws.id, monitor: made }, announce: `Added ${spec.label} to ${ws.label}.` }
    },
  }
}

function computer(label: string, shape: Omit<Computer, 'id' | 'label'>): InsertEntry {
  return {
    id: shape.kind,
    label,
    size: () => null,
    build: ({ state }) => {
      const ws = targetWorkstation(state)
      if (typeof ws === 'string') {
        return { ok: false, reason: ws }
      }
      if (ws.computers.length >= MAX_COMPUTERS) {
        return { ok: false, reason: `This workstation has ${MAX_COMPUTERS} computers, the most it takes.` }
      }
      const made: Computer = { ...shape, id: crypto.randomUUID(), label }
      return { ok: true, action: { type: 'addComputer', workstationId: ws.id, computer: made }, announce: `Added ${label} to ${ws.label}.` }
    },
  }
}

const workstation: InsertEntry = {
  id: 'workstation',
  label: 'Workstation',
  size: () => ({ w: DEFAULT_DESK.width, h: DEFAULT_DESK.depth }),
  build: ({ state }) => ({
    ok: true,
    action: { type: 'addWorkstation', at: workstationSpot(state.layout.room) },
    announce: `Added Workstation. ${SELECTED}`,
  }),
}

const onTheWall = FURNITURE_LIBRARY.filter((t) => t.layer === 'wall')
const ceiling = (room: Room): number => room.height
const fixed = (h: number) => (): number => h

export const INSERT_GROUPS: readonly InsertGroup[] = [
  { id: 'furniture', label: 'Furniture', entries: FURNITURE_LIBRARY.filter((t) => t.layer !== 'wall').map(furniture) },
  {
    id: 'openings',
    label: 'Doors and windows',
    entries: [
      opening('door', 'Door', { kind: 'door', width: 80, height: 200, hinge: 'start', swing: 'in' }),
      opening('patio', 'Patio door', { kind: 'patio', width: 180, height: 210, opens: 'start' }),
      opening('opening', 'Open doorway', { kind: 'opening', width: 90, height: 200 }),
      opening('window', 'Window', { kind: 'window', width: 100, sill: 90, height: 120 }),
    ],
  },
  {
    id: 'services',
    label: 'Power and pipes',
    entries: [
      feature('Socket', { kind: 'socket', width: 8, z: 30, height: fixed(8), protrusion: 1 }),
      feature('Light switch', { kind: 'switch', width: 8, z: 105, height: fixed(8), protrusion: 1 }),
      feature('Radiator', { kind: 'radiator', width: 100, z: 15, height: fixed(60), protrusion: 10 }),
      feature('Pipe', { kind: 'pipe', width: 4, z: 0, height: ceiling, protrusion: 4 }),
    ],
  },
  { id: 'wall', label: 'On the wall', entries: onTheWall.map(furniture) },
  {
    id: 'desk',
    label: 'Desk',
    entries: [
      workstation,
      monitor(),
      computer('Tower PC', { kind: 'tower', w: 20, d: 45, h: 45, place: 'under-right' }),
      computer('Mini PC', { kind: 'mini', w: 12, d: 12, h: 5, place: 'desk-right' }),
      computer('Laptop', { kind: 'laptop', w: 31, d: 22, h: 2, place: 'desk-right', laptopMode: 'open' }),
    ],
  },
]
