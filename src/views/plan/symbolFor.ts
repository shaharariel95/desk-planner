import type { SceneBox } from '../../domain/scene/types'

export type SymbolName =
  | 'desk-top'
  | 'leg'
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
  | 'keyboard'
  | 'mouse'
  | 'sofa'
  | 'table'
  | 'round-table'
  | 'dining-chair'
  | 'floor-lamp'
  | 'plant'
  | 'nightstand'
  | 'floor-fan'
  | 'rug'
  | 'tv'
  | 'wall-shelf'
  | 'coat-rack'
  | 'radiator'
  | 'pipe'

const WORKSTATION_SYMBOLS: ReadonlySet<string> = new Set([
  'desk-top',
  'leg',
  'tower',
  'mini',
  'laptop',
  'monitor-panel',
  'monitor-stand',
  'chair',
  'under-desk',
  'keyboard',
  'mouse',
])

export function symbolFor(b: Pick<SceneBox, 'role' | 'kind'> & Partial<Pick<SceneBox, 'feature'>>): SymbolName | null {
  if (WORKSTATION_SYMBOLS.has(b.role)) {
    return b.role as SymbolName
  }
  if (b.role === 'wall-feature') {
    return b.feature?.kind === 'radiator' || b.feature?.kind === 'pipe' ? b.feature.kind : null
  }
  if (b.role === 'rug') {
    return 'rug'
  }
  if (b.role === 'wall-item') {
    return b.kind === 'tv' || b.kind === 'wall-shelf' || b.kind === 'coat-rack' ? b.kind : null
  }
  if (b.role !== 'furniture') {
    return null
  }
  switch (b.kind) {
    case 'bookshelf':
    case 'drawer-unit':
    case 'wardrobe':
    case 'armchair':
    case 'sofa':
    case 'plant':
    case 'nightstand':
    case 'floor-fan':
    case 'table':
    case 'round-table':
    case 'dining-chair':
    case 'floor-lamp':
      return b.kind
    case 'coffee-table':
      return 'table'
    case 'bed-single':
    case 'bed-double':
    case 'bed-queen':
    case 'bed-king':
      return 'bed'
    default:
      return null
  }
}
