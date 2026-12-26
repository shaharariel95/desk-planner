import { z } from 'zod'
import type { CompareState, EditorState } from '../state/actions'
import { MAX_MONITOR_ANGLE, type Layout, type Person, type PowerSettings, type Room } from './model'
import { isValidRoom } from './geometry/polygon'
import { MAX_CORNERS, rectRoom } from './walls'
import type { Units } from './units'

// Must run before any schema is built: zod probes `new Function` then, which the CSP (no unsafe-eval) reports.
z.config({ jitless: true })

export const SCHEMA_VERSION = 3
export const MAX_LENGTH_CM = 2000
export const MAX_ITEMS = 300
const MAX_WORKSTATIONS = 20
const MAX_WALL_ELEMENTS = 100
const MAX_PARTS = 10

export interface PersistedState {
  version: number
  units: Units
  layout: Layout
  compare: CompareState | null
  person: Person
  power: PowerSettings
}

export type ParseResult = { ok: true; state: PersistedState } | { ok: false; reason: 'invalid' | 'newer-version' }

export type Migrations = Record<number, (old: unknown) => unknown>

interface Version2Layout {
  room: { width: number; depth: number; height: number; floorTile?: { size: number } }
}

function cornersOf<T extends Version2Layout>(layout: T): Omit<T, 'room'> & { room: Room } {
  const { width, depth, height, floorTile } = layout.room
  const room = rectRoom(width, depth, height)
  return { ...layout, room: floorTile ? { ...room, floorTile } : room }
}

export const migrations: Migrations = {
  1: (old) => ({ ...(old as object), version: 2 }),
  2: (old) => {
    const v2 = old as { layout: Version2Layout; compare: { other: Version2Layout } | null }
    return {
      ...v2,
      version: 3,
      layout: cornersOf(v2.layout),
      compare: v2.compare && { ...v2.compare, other: cornersOf(v2.compare.other) },
    }
  },
}

const size = z.number().min(1).max(MAX_LENGTH_CM)
const amount = z.number().min(0)
const coord = z.number()
const wall = z.string()
const corner = z.object({ id: z.string(), name: z.string(), x: z.number().min(-MAX_LENGTH_CM).max(MAX_LENGTH_CM), y: z.number().min(-MAX_LENGTH_CM).max(MAX_LENGTH_CM) })
const rotation = z.number().int().min(0).max(359)
const colour = z.string().regex(/^#[0-9a-f]{6}$/).optional()

const opening = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('door'),
    id: z.string(),
    wall,
    offset: coord,
    width: size,
    height: size,
    hinge: z.enum(['start', 'end']),
    swing: z.enum(['in', 'out']),
  }),
  z.object({ kind: z.literal('window'), id: z.string(), wall, offset: coord, width: size, sill: amount, height: size }),
  z.object({ kind: z.literal('opening'), id: z.string(), wall, offset: coord, width: size, height: size }),
  z.object({ kind: z.literal('patio'), id: z.string(), wall, offset: coord, width: size, height: size, opens: z.enum(['start', 'end']) }),
])

const wallFeature = z.object({
  id: z.string(),
  kind: z.enum(['socket', 'radiator', 'switch', 'pipe', 'other']),
  wall,
  offset: coord,
  width: size,
  z: amount,
  height: size,
  protrusion: size,
  label: z.string().optional(),
})

const item = z.object({
  id: z.string(),
  kind: z.enum([
    'bed-single',
    'bed-double',
    'bed-queen',
    'bed-king',
    'wardrobe',
    'drawer-unit',
    'bookshelf',
    'nightstand',
    'floor-fan',
    'armchair',
    'sofa',
    'table',
    'round-table',
    'dining-chair',
    'coffee-table',
    'floor-lamp',
    'plant',
    'rug',
    'picture',
    'wall-shelf',
    'tv',
    'coat-rack',
  ]),
  label: z.string(),
  layer: z.enum(['floor', 'wall', 'rug']),
  x: coord,
  y: coord,
  rotation,
  w: size,
  d: size,
  h: size,
  color: colour,
  wall: z.object({ wall, offset: coord, z: amount }).optional(),
})

const desk = z.object({
  shape: z.enum(['rect', 'L']),
  width: size,
  depth: size,
  thickness: size,
  height: z.union([size, z.object({ min: size, max: size })]),
  material: z.enum(['chipboard', 'plywood', 'steel-frame']),
  color: colour,
  wing: z.object({ side: z.enum(['left', 'right']), length: size, depth: size }).optional(),
  legs: z.object({
    type: z.enum(['frame', 'panel', 'pedestal', 'sitstand']),
    width: size,
    depth: size,
    insetFromEnds: coord,
    offsetFromBack: coord,
    pattern: z.enum(['solid', 'holes']).optional(),
  }),
})

const positive = z.number().positive()

const monitorSpec = z.object({
  label: z.string(),
  diagonalIn: positive,
  width: positive,
  panelHeight: positive,
  depthNoStand: positive,
  weightNoStand: amount,
  stand: z
    .object({ baseW: positive.optional(), baseD: positive, minTop: amount, maxTop: amount, weight: amount })
    .optional(),
  vesa: z.string().optional(),
  inputs: z.array(z.enum(['dp-1.2', 'dp-1.4', 'dp-2.1', 'hdmi', 'hdmi-1.4', 'hdmi-2.0', 'hdmi-2.1', 'usb-c-dp-alt'])),
  resolution: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  maxRefresh: positive,
  typicalWatts: amount,
  dpOutMst: z.boolean().optional(),
  usbcUpstream: z.enum(['data', 'video+power']).optional(),
})

const monitor = z.object({
  id: z.string(),
  catalogueId: z.string().optional(),
  custom: monitorSpec.optional(),
  mount: z.enum(['stand', 'arm']),
  orientation: z.enum(['landscape', 'portrait']),
  angle: z.number().int().min(0).max(MAX_MONITOR_ANGLE).optional(),
})

const computer = z.object({
  id: z.string(),
  kind: z.enum(['tower', 'mini', 'laptop']),
  label: z.string(),
  w: size,
  d: size,
  h: size,
  place: z.enum(['under-left', 'under-right', 'desk-left', 'desk-right']),
  laptopMode: z.enum(['open', 'closed-vertical']).optional(),
  watts: amount.optional(),
})

const workstation = z.object({
  id: z.string(),
  label: z.string(),
  placement: z.object({ x: coord, y: coord, rotation }),
  desk,
  monitors: z.array(monitor).max(MAX_PARTS),
  monitorGroup: z.object({ centreOffset: coord, setback: coord }),
  computers: z.array(computer).max(MAX_PARTS),
  underDesk: z
    .array(z.object({ id: z.string(), label: z.string(), w: size, d: size, h: size, side: z.enum(['left', 'right']) }))
    .max(MAX_PARTS),
  chair: z.object({ w: size, d: size, seatHeight: size }).nullable(),
  keyboard: z.object({ w: size, d: size, h: size }).nullable().default(null),
  mouse: z.object({ w: size, d: size, h: size }).nullable().default(null),
})

const layout = z.object({
  id: z.string(),
  name: z.string(),
  room: z.object({ corners: z.array(corner).min(3).max(MAX_CORNERS), height: size, floorTile: z.object({ size }).optional(), floorColor: colour, wallColor: colour }),
  openings: z.array(opening).max(MAX_WALL_ELEMENTS),
  wallFeatures: z.array(wallFeature).max(MAX_WALL_ELEMENTS),
  items: z.array(item).max(MAX_ITEMS),
  workstations: z.array(workstation).max(MAX_WORKSTATIONS),
}).superRefine((l, ctx) => {
  const ids = new Set(l.room.corners.map((c) => c.id))
  const refs = [...l.openings.map((o) => o.wall), ...l.wallFeatures.map((f) => f.wall), ...l.items.flatMap((i) => (i.wall ? [i.wall.wall] : []))]
  if (ids.size !== l.room.corners.length || refs.some((r) => !ids.has(r))) {
    ctx.addIssue({ code: 'custom', message: 'Every wall must be one of the room’s walls' })
  }
  if (!isValidRoom(l.room)) {
    ctx.addIssue({ code: 'custom', message: 'The walls must not cross, and must run clockwise' })
  }
}) satisfies z.ZodType<Layout>

const persisted = z.object({
  version: z.literal(SCHEMA_VERSION),
  units: z.enum(['cm', 'in']),
  layout,
  compare: z.object({ other: layout, ghost: z.boolean(), originalName: z.string(), showingBefore: z.boolean() }).nullable(),
  person: z.object({ stature: size, seatHeight: size, eyeHeightOverride: size.nullable(), eyeBeyondDeskEdge: coord }),
  power: z.object({ preset: z.enum(['230v-16a', '120v-15a', 'custom']), ratingW: z.number().min(1) }),
}) satisfies z.ZodType<PersistedState>

export function toPersisted(state: EditorState): PersistedState {
  return {
    version: SCHEMA_VERSION,
    units: state.units,
    layout: state.layout,
    compare: state.compare,
    person: state.person,
    power: state.power,
  }
}

function versionOf(input: unknown): number | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return null
  }
  const version = (input as { version?: unknown }).version
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return null
  }
  return version
}

export function parsePersisted(input: unknown, chain: Migrations = migrations): ParseResult {
  let current = input
  let version = versionOf(current)
  if (version === null) {
    return { ok: false, reason: 'invalid' }
  }
  if (version > SCHEMA_VERSION) {
    return { ok: false, reason: 'newer-version' }
  }
  while (version < SCHEMA_VERSION) {
    const migrate = chain[version]
    if (!migrate) {
      return { ok: false, reason: 'invalid' }
    }
    try {
      current = migrate(current)
    } catch {
      return { ok: false, reason: 'invalid' }
    }
    const next = versionOf(current)
    if (next === null || next <= version) {
      return { ok: false, reason: 'invalid' }
    }
    version = next
  }
  const result = persisted.safeParse(current)
  if (!result.success) {
    return { ok: false, reason: 'invalid' }
  }
  return { ok: true, state: result.data }
}
