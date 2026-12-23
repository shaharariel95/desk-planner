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
  | 'plant'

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

export function symbolFor(b: Pick<SceneBox, 'role' | 'kind'>): SymbolName | null {
  if (WORKSTATION_SYMBOLS.has(b.role)) {
    return b.role as SymbolName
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
      return b.kind
    case 'bed-single':
    case 'bed-double':
    case 'bed-queen':
    case 'bed-king':
      return 'bed'
    default:
      return null
  }
}
