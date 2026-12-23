import { FURNITURE_LIBRARY, wallItemZ, type FurnitureTemplate } from '../../data/furniture'
import { MAX_MONITORS, MONITORS } from '../../data/monitors'
import { COMPUTER_DEFAULTS, FEATURE_DEFAULTS, OPENING_DEFAULTS, type FeatureShape, type OpeningShape } from '../../data/wallThings'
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
      const mount = freeWallSpot(layout, t.w, 'wall-item', ctx.preferWall, { z: wallItemZ(t), h: t.h, depth: t.d })
      return { ok: true, action: { type: 'addItem', kind: t.kind, at, mount }, announce: `Added ${t.label}. ${SELECTED}` }
    },
  }
}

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

function featureHeight(shape: FeatureShape, room: Room): number {
  return shape.height === 'ceiling' ? room.height : shape.height
}

function feature(label: string, shape: FeatureShape): InsertEntry {
  return {
    id: shape.kind,
    label,
    size: (room) => ({ w: shape.width, h: featureHeight(shape, room) }),
    build: (ctx) => {
      const { layout } = ctx.state
      const height = featureHeight(shape, layout.room)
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

export const INSERT_GROUPS: readonly InsertGroup[] = [
  { id: 'furniture', label: 'Furniture', entries: FURNITURE_LIBRARY.filter((t) => t.layer !== 'wall').map(furniture) },
  {
    id: 'openings',
    label: 'Doors and windows',
    entries: [
      opening('door', 'Door', OPENING_DEFAULTS.door),
      opening('patio', 'Patio door', OPENING_DEFAULTS.patio),
      opening('opening', 'Open doorway', OPENING_DEFAULTS.opening),
      opening('window', 'Window', OPENING_DEFAULTS.window),
    ],
  },
  {
    id: 'services',
    label: 'Power and pipes',
    entries: [
      feature('Socket', FEATURE_DEFAULTS.socket),
      feature('Light switch', FEATURE_DEFAULTS.switch),
      feature('Radiator', FEATURE_DEFAULTS.radiator),
      feature('Pipe', FEATURE_DEFAULTS.pipe),
    ],
  },
  { id: 'wall', label: 'On the wall', entries: onTheWall.map(furniture) },
  {
    id: 'desk',
    label: 'Desk',
    entries: [
      workstation,
      monitor(),
      computer('Tower PC', COMPUTER_DEFAULTS.tower),
      computer('Mini PC', COMPUTER_DEFAULTS.mini),
      computer('Laptop', COMPUTER_DEFAULTS.laptop),
    ],
  },
]
