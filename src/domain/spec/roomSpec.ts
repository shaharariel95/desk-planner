import { z } from 'zod'
import { MAX_MONITOR_ANGLE, type FurnitureKind } from '../model'

// Must run before any schema is built: zod probes `new Function` then, which the CSP (no unsafe-eval) reports.
z.config({ jitless: true })

/** The version of the short room spec that AIs write; see llms.txt at the repository root. */
export const SPEC_VERSION = 1

const length = z.number().finite()
const positive = z.number().finite().positive()
const ref = z.string().min(1)

/** Where along a wall: a distance from its start to the near edge, or an anchor. */
const along = z.union([length, z.enum(['start', 'center', 'centre', 'end'])])

const place = z.object({
  wall: z.string().optional(),
  at: along.optional(),
  gap: length.optional(),
  beside: ref.optional(),
  side: z.enum(['left', 'right']).optional(),
  opposite: ref.optional(),
  under: ref.optional(),
  above: ref.optional(),
  x: length.optional(),
  y: length.optional(),
  rotation: z.number().finite().optional(),
  z: length.optional(),
})

const item = place.extend({
  id: z.string().optional(),
  kind: z.string().min(1),
  label: z.string().optional(),
  w: positive.optional(),
  d: positive.optional(),
  h: positive.optional(),
})

const monitor = z.union([
  z.string(),
  positive,
  z.object({
    model: z.string().optional(),
    size: positive.optional(),
    arm: z.boolean().optional(),
    portrait: z.boolean().optional(),
    angle: z.number().min(0).max(MAX_MONITOR_ANGLE).optional(),
  }),
])

const desk = place.extend({
  id: z.string().optional(),
  label: z.string().optional(),
  width: positive.optional(),
  depth: positive.optional(),
  height: positive.optional(),
  material: z.enum(['chipboard', 'plywood', 'steel-frame']).optional(),
  standing: z.union([z.boolean(), z.object({ lowest: positive.optional(), highest: positive.optional() })]).optional(),
  monitors: z.array(monitor).max(4).optional(),
  computers: z.array(z.enum(['tower', 'mini', 'laptop'])).max(4).optional(),
  chair: z.boolean().optional(),
})

const onWall = z.object({ id: z.string().optional(), wall: z.string(), at: along.optional() })

export const roomSpecSchema = z.object({
  spec: z.number().optional(),
  name: z.string().optional(),
  units: z.enum(['cm', 'in']).optional(),
  room: z.union([
    z.object({ width: positive, depth: positive, height: positive.optional() }),
    z.object({
      corners: z.array(z.tuple([length, length])).min(3).max(24),
      names: z.array(z.string()).optional(),
      height: positive.optional(),
    }),
  ]),
  doors: z
    .array(onWall.extend({ width: positive.optional(), height: positive.optional(), hinge: z.enum(['start', 'end']).optional(), swing: z.enum(['in', 'out']).optional() }))
    .optional(),
  windows: z.array(onWall.extend({ width: positive.optional(), height: positive.optional(), sill: length.optional() })).optional(),
  doorways: z.array(onWall.extend({ width: positive.optional(), height: positive.optional() })).optional(),
  patios: z.array(onWall.extend({ width: positive.optional(), height: positive.optional(), opens: z.enum(['start', 'end']).optional() })).optional(),
  features: z
    .array(onWall.extend({ kind: z.enum(['socket', 'switch', 'radiator', 'pipe']), width: positive.optional(), height: positive.optional(), z: length.optional() }))
    .optional(),
  items: z.array(item).max(300).optional(),
  desks: z.array(desk).max(20).optional(),
})

export type RoomSpec = z.infer<typeof roomSpecSchema>
export type SpecItem = z.infer<typeof item>
export type SpecDesk = z.infer<typeof desk>
export type SpecPlace = z.infer<typeof place>
export type SpecMonitor = z.infer<typeof monitor>

const KINDS: readonly FurnitureKind[] = [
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
  'plant',
  'rug',
  'picture',
  'wall-shelf',
  'tv',
  'coat-rack',
]

const ALIASES: Record<string, FurnitureKind> = {
  bed: 'bed-double',
  'single-bed': 'bed-single',
  'double-bed': 'bed-double',
  'queen-bed': 'bed-queen',
  'king-bed': 'bed-king',
  closet: 'wardrobe',
  drawers: 'drawer-unit',
  dresser: 'drawer-unit',
  'chest-of-drawers': 'drawer-unit',
  bookcase: 'bookshelf',
  shelves: 'bookshelf',
  'bedside-table': 'nightstand',
  fan: 'floor-fan',
  couch: 'sofa',
  chair: 'armchair',
  'house-plant': 'plant',
  carpet: 'rug',
  poster: 'picture',
  painting: 'picture',
  frame: 'picture',
  shelf: 'wall-shelf',
  'wall-tv': 'tv',
  television: 'tv',
  'coats': 'coat-rack',
  hooks: 'coat-rack',
}

/** A furniture kind from what an AI might write: "Double bed", "double_bed" and "bed" all work. */
export function kindFrom(text: string): FurnitureKind | null {
  const key = text.trim().toLowerCase().replace(/[\s_]+/g, '-')
  const found = KINDS.find((k) => k === key)
  return found ?? ALIASES[key] ?? null
}

export const SPEC_KINDS = KINDS

/** The height range of `standing: true`, in cm. */
export const STANDING = { min: 65, max: 125 } as const

const LENGTH_KEYS: ReadonlySet<string> = new Set(['width', 'depth', 'height', 'at', 'gap', 'w', 'd', 'h', 'z', 'sill', 'x', 'y', 'lowest', 'highest'])
const CM_PER_IN = 2.54

/** Turns an inch spec into centimetres, so the rest of the expansion only sees cm. */
export function toCentimetres(spec: RoomSpec): RoomSpec {
  if (spec.units !== 'in') {
    return spec
  }
  const convert = (value: unknown, key: string | null): unknown => {
    if (typeof value === 'number' && key !== null && LENGTH_KEYS.has(key)) {
      return Math.round(value * CM_PER_IN * 10) / 10
    }
    if (Array.isArray(value)) {
      if (key === 'corners') {
        return value.map((p: [number, number]) => p.map((n) => Math.round(n * CM_PER_IN * 10) / 10))
      }
      return value.map((v) => convert(v, null))
    }
    if (typeof value === 'object' && value !== null) {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convert(v, k)]))
    }
    return value
  }
  return { ...(convert(spec, null) as RoomSpec), units: 'cm' }
}
