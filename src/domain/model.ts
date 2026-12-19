export type Wall = 'back' | 'right' | 'front' | 'left'
export type Rotation = 0 | 90 | 180 | 270

export interface Vec2 {
  x: number
  y: number
}

export interface Room {
  width: number
  depth: number
  height: number
  floorTile?: { size: number }
}

export type Opening =
  | {
      kind: 'door'
      id: string
      wall: Wall
      offset: number
      width: number
      height: number
      hinge: 'start' | 'end'
      swing: 'in' | 'out'
    }
  | { kind: 'window'; id: string; wall: Wall; offset: number; width: number; sill: number; height: number }
  | { kind: 'opening'; id: string; wall: Wall; offset: number; width: number; height: number }

export type Door = Extract<Opening, { kind: 'door' }>
export type Window = Extract<Opening, { kind: 'window' }>

export interface WallFeature {
  id: string
  kind: 'socket' | 'radiator' | 'switch' | 'pipe' | 'other'
  wall: Wall
  offset: number
  width: number
  z: number
  height: number
  protrusion: number
  label?: string
}

export type FurnitureKind =
  | 'bed-single'
  | 'bed-double'
  | 'bed-queen'
  | 'bed-king'
  | 'wardrobe'
  | 'drawer-unit'
  | 'bookshelf'
  | 'nightstand'
  | 'floor-fan'
  | 'armchair'
  | 'plant'
  | 'rug'
  | 'picture'
  | 'wall-shelf'
  | 'tv'

export type ItemLayer = 'floor' | 'wall' | 'rug'

export interface FurnitureItem {
  id: string
  kind: FurnitureKind
  label: string
  layer: ItemLayer
  x: number
  y: number
  rotation: Rotation
  w: number
  d: number
  h: number
  wall?: { wall: Wall; offset: number; z: number }
}

export interface Layout {
  id: string
  name: string
  room: Room
  openings: Opening[]
  wallFeatures: WallFeature[]
  items: FurnitureItem[]
}

export function blankLayout(): Layout {
  return {
    id: 'blank',
    name: 'Blank room',
    room: { width: 300, depth: 300, height: 250 },
    openings: [
      { kind: 'door', id: 'door-1', wall: 'front', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' },
    ],
    wallFeatures: [],
    items: [],
  }
}
