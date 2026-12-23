import { turnPoint, quadSize } from '../../domain/geometry/shape'
import type { Vec2 } from '../../domain/model'
import type { SceneBox } from '../../domain/scene/types'

export type ElevationSymbol =
  | 'tower'
  | 'mini'
  | 'laptop'
  | 'monitor-panel'
  | 'chair'
  | 'under-desk'
  | 'bookshelf'
  | 'drawer-unit'
  | 'wardrobe'
  | 'armchair'
  | 'bed'
  | 'monitor-stand'
  | 'sofa'
  | 'coat-rack'

const EPS = 1e-6

const PART_SYMBOLS: ReadonlySet<string> = new Set(['tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk'])

function symbolOf(b: Pick<SceneBox, 'role' | 'kind'>): ElevationSymbol | null {
  if (PART_SYMBOLS.has(b.role)) {
    return b.role as ElevationSymbol
  }
  if (b.role === 'wall-item' && b.kind === 'coat-rack') {
    return 'coat-rack'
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

/** A symbol only when the viewer sees the item's whole front, square on; sides, backs and turned items stay plain. */
export function elevationSymbolFor(b: Pick<SceneBox, 'role' | 'kind' | 'angle' | 'shape'>, inward: Vec2, faceW: number): ElevationSymbol | null {
  const front = turnPoint({ x: 0, y: 1 }, b.angle)
  if (front.x * inward.x + front.y * inward.y < 1 - EPS) {
    return null
  }
  if (Math.abs(faceW - quadSize(b.shape).w) > EPS) {
    return null
  }
  return symbolOf(b)
}
