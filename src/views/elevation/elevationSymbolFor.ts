import { turnPoint, quadSize } from '../../domain/geometry/shape'
import type { FurnitureKind, Vec2 } from '../../domain/model'
import type { SceneBox } from '../../domain/scene/types'

type FrontSymbol =
  | 'tower'
  | 'mini'
  | 'laptop'
  | 'monitor-panel'
  | 'monitor-stand'
  | 'chair'
  | 'under-desk'
  | 'bookshelf'
  | 'drawer-unit'
  | 'wardrobe'
  | 'armchair'
  | 'bed'
  | 'sofa'
  | 'coat-rack'
  | 'nightstand'
  | 'floor-fan'
  | 'plant'
  | 'table'
  | 'round-table'
  | 'dining-chair'
  | 'floor-lamp'
  | 'picture'
  | 'tv'
  | 'socket'
  | 'switch'
  | 'radiator'
  | 'pipe'

type SideSymbol =
  | 'bed-side'
  | 'sofa-side'
  | 'armchair-side'
  | 'cabinet-side'
  | 'nightstand-side'
  | 'floor-fan-side'
  | 'dining-chair-side'
  | 'chair-side'
  | 'monitor-side'
  | 'tower-side'
  | 'laptop-side'
  | 'leg-holes'

type BackSymbol = 'sofa-back' | 'chair-back' | 'monitor-back'

export type ElevationSymbol = FrontSymbol | SideSymbol | BackSymbol

/** `flip`: the profile's front points left in the drawing, so it is drawn mirrored. */
export interface FaceSymbol {
  name: ElevationSymbol
  flip: boolean
}

type Box = Pick<SceneBox, 'role' | 'kind' | 'angle' | 'shape' | 'feature'>

const EPS = 1e-6

const PART_FRONTS: ReadonlySet<string> = new Set(['tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk'])
const FLOOR_FRONTS: ReadonlySet<string> = new Set(['bed', 'bookshelf', 'drawer-unit', 'wardrobe', 'armchair', 'sofa', 'nightstand', 'floor-fan', 'plant', 'table', 'round-table', 'dining-chair', 'floor-lamp'])
/** Drawn the same from every side. */
const ALL_ROUND: ReadonlySet<string> = new Set(['plant', 'table', 'round-table', 'floor-lamp'])
const WALL_FRONTS: ReadonlySet<string> = new Set(['coat-rack', 'picture', 'tv'])

const SIDES: Record<string, SideSymbol> = {
  bed: 'bed-side',
  sofa: 'sofa-side',
  armchair: 'armchair-side',
  wardrobe: 'cabinet-side',
  bookshelf: 'cabinet-side',
  'drawer-unit': 'cabinet-side',
  nightstand: 'nightstand-side',
  'floor-fan': 'floor-fan-side',
  'dining-chair': 'dining-chair-side',
  chair: 'chair-side',
  'monitor-panel': 'monitor-side',
  tower: 'tower-side',
  laptop: 'laptop-side',
}

const BACKS: Record<string, BackSymbol | 'floor-fan' | 'dining-chair'> = {
  'floor-fan': 'floor-fan',
  'dining-chair': 'dining-chair',
  sofa: 'sofa-back',
  armchair: 'sofa-back',
  chair: 'chair-back',
  'monitor-panel': 'monitor-back',
}

function furnitureKey(kind: FurnitureKind | null): string | null {
  if (kind?.startsWith('bed-')) {
    return 'bed'
  }
  if (kind === 'coffee-table') {
    return 'table'
  }
  return kind
}

/** Workstation parts go by role, furniture and wall items by kind. */
function keyOf(b: Box): string | null {
  if (b.role === 'furniture' || b.role === 'wall-item') {
    return furnitureKey(b.kind)
  }
  return b.role
}

function frontOf(b: Box): FrontSymbol | null {
  if (PART_FRONTS.has(b.role)) {
    return b.role as FrontSymbol
  }
  if (b.role === 'wall-feature') {
    return b.feature && b.feature.kind !== 'other' ? b.feature.kind : null
  }
  const key = keyOf(b)
  if (key && ((b.role === 'furniture' && FLOOR_FRONTS.has(key)) || (b.role === 'wall-item' && WALL_FRONTS.has(key)))) {
    return key as FrontSymbol
  }
  return null
}

function sideOf(b: Box, legs: 'solid' | 'holes' | undefined): ElevationSymbol | null {
  if (b.role === 'leg') {
    return legs === 'holes' ? 'leg-holes' : null
  }
  const key = keyOf(b)
  if (key && ALL_ROUND.has(key)) {
    return key as FrontSymbol
  }
  return key && b.role !== 'wall-item' ? (SIDES[key] ?? null) : null
}

function backOf(b: Box): ElevationSymbol | null {
  const key = keyOf(b)
  if (key && ALL_ROUND.has(key)) {
    return key as FrontSymbol
  }
  return key ? (BACKS[key] ?? null) : null
}

/** A symbol only for a face seen square on: the front, a side (as a profile) or the back of seats and screens. */
export function elevationSymbolFor(b: Box, frame: { inward: Vec2; dir: Vec2 }, faceW: number, legs?: 'solid' | 'holes'): FaceSymbol | null {
  const front = turnPoint({ x: 0, y: 1 }, b.angle)
  const facing = front.x * frame.inward.x + front.y * frame.inward.y
  const across = front.x * frame.dir.x + front.y * frame.dir.y
  const size = quadSize(b.shape)
  let name: ElevationSymbol | null = null
  if (facing > 1 - EPS && Math.abs(faceW - size.w) <= EPS) {
    name = frontOf(b)
  } else if (facing < -1 + EPS && Math.abs(faceW - size.w) <= EPS) {
    name = backOf(b)
  } else if (Math.abs(across) > 1 - EPS && Math.abs(faceW - size.d) <= EPS) {
    name = sideOf(b, legs)
  }
  return name ? { name, flip: Math.abs(across) > 1 - EPS && across < 0 } : null
}
