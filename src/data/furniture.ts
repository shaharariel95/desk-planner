import type { FurnitureItem, FurnitureKind, ItemLayer, Vec2, Wall } from '../domain/model'

export interface FurnitureTemplate {
  kind: FurnitureKind
  label: string
  layer: ItemLayer
  w: number
  d: number
  h: number
  /** Height of a wall item's bottom edge, when it isn't the default. */
  z?: number
}

export const DEFAULT_WALL_ITEM_Z = 150

export function wallItemZ(t: FurnitureTemplate): number {
  return t.z ?? DEFAULT_WALL_ITEM_Z
}

export const FURNITURE_LIBRARY: readonly FurnitureTemplate[] = [
  { kind: 'bed-single', label: 'Single bed', layer: 'floor', w: 90, d: 200, h: 50 },
  { kind: 'bed-double', label: 'Double bed', layer: 'floor', w: 140, d: 200, h: 50 },
  { kind: 'bed-queen', label: 'Queen bed', layer: 'floor', w: 160, d: 200, h: 50 },
  { kind: 'bed-king', label: 'King bed', layer: 'floor', w: 180, d: 200, h: 50 },
  { kind: 'wardrobe', label: 'Wardrobe', layer: 'floor', w: 100, d: 60, h: 200 },
  { kind: 'drawer-unit', label: 'Drawer unit', layer: 'floor', w: 40, d: 50, h: 60 },
  { kind: 'bookshelf', label: 'Bookshelf', layer: 'floor', w: 80, d: 30, h: 180 },
  { kind: 'nightstand', label: 'Nightstand', layer: 'floor', w: 45, d: 40, h: 55 },
  { kind: 'floor-fan', label: 'Floor fan', layer: 'floor', w: 40, d: 40, h: 110 },
  { kind: 'armchair', label: 'Armchair', layer: 'floor', w: 80, d: 85, h: 90 },
  { kind: 'sofa', label: 'Sofa', layer: 'floor', w: 200, d: 90, h: 85 },
  { kind: 'table', label: 'Table', layer: 'floor', w: 120, d: 80, h: 75 },
  { kind: 'round-table', label: 'Round table', layer: 'floor', w: 100, d: 100, h: 75 },
  { kind: 'dining-chair', label: 'Dining chair', layer: 'floor', w: 45, d: 50, h: 90 },
  { kind: 'coffee-table', label: 'Coffee table', layer: 'floor', w: 110, d: 60, h: 42 },
  { kind: 'floor-lamp', label: 'Floor lamp', layer: 'floor', w: 35, d: 35, h: 160 },
  { kind: 'plant', label: 'Plant', layer: 'floor', w: 40, d: 40, h: 100 },
  { kind: 'rug', label: 'Rug', layer: 'rug', w: 160, d: 230, h: 1 },
  { kind: 'picture', label: 'Picture', layer: 'wall', w: 60, d: 3, h: 40 },
  { kind: 'wall-shelf', label: 'Wall shelf', layer: 'wall', w: 80, d: 25, h: 3 },
  { kind: 'tv', label: 'Wall TV', layer: 'wall', w: 123, d: 7, h: 71 },
  { kind: 'coat-rack', label: 'Wall coat rack', layer: 'wall', w: 90, d: 30, h: 100, z: 80 },
]

export function templateFor(kind: FurnitureKind): FurnitureTemplate {
  const template = FURNITURE_LIBRARY.find((t) => t.kind === kind)
  if (!template) {
    throw new Error(`Unknown furniture kind: ${kind}`)
  }
  return template
}

export function createItem(kind: FurnitureKind, at: Vec2, id: string, mount?: { wall: Wall; offset: number }): FurnitureItem {
  const template = templateFor(kind)
  const { label, layer, w, d, h } = template
  const item: FurnitureItem = { id, kind, label, layer, x: at.x, y: at.y, rotation: 0, w, d, h }
  if (layer === 'wall') {
    const { wall, offset } = mount ?? { wall: 'back', offset: at.x }
    item.wall = { wall, offset, z: wallItemZ(template) }
  }
  return item
}
