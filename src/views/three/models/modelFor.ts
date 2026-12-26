import type { CheckStatus } from '../../../domain/checks/types'
import { OPEN_LAPTOP } from '../../../domain/scene/workstationLayout'
import type { FurnitureKind } from '../../../domain/model'
import type { Scene, SceneBox, SceneMonitor } from '../../../domain/scene/types'

export type ModelKind =
  | 'desk-top'
  | 'leg-frame'
  | 'leg-panel'
  | 'leg-panel-holes'
  | 'leg-pedestal'
  | 'leg-sitstand'
  | 'tower'
  | 'mini'
  | 'laptop-open'
  | 'laptop-closed'
  | 'monitor-panel'
  | 'monitor-stand'
  | 'chair'
  | 'keyboard'
  | 'mouse'
  | 'sofa'
  | 'coat-rack'
  | 'monitor-arm'
  | 'bed'
  | 'wardrobe'
  | 'drawer-unit'
  | 'bookshelf'
  | 'nightstand'
  | 'armchair'
  | 'floor-fan'
  | 'table'
  | 'round-table'
  | 'dining-chair'
  | 'coffee-table'
  | 'floor-lamp'
  | 'plant'
  | 'rug'
  | 'picture'
  | 'wall-shelf'
  | 'tv'
  | 'socket'
  | 'switch'
  | 'radiator'
  | 'pipe'

export const STATUS_COLOURS: Record<CheckStatus, string> = { pass: '', warn: '#c98a1a', fail: '#b3261e' }
const OVERLAY_OPACITY = 0.35

function legModel(scene: Scene, b: SceneBox): ModelKind {
  const legs = scene.workstations.find((ws) => ws.id === b.workstationId)?.desk.legs
  switch (legs?.type) {
    case 'panel':
      return legs.pattern === 'holes' ? 'leg-panel-holes' : 'leg-panel'
    case 'pedestal':
      return 'leg-pedestal'
    case 'sitstand':
      return 'leg-sitstand'
    default:
      return 'leg-frame'
  }
}

export function modelFor(scene: Scene, b: SceneBox): ModelKind | null {
  switch (b.role) {
    case 'leg':
      return legModel(scene, b)
    case 'laptop':
      return b.box.z > 0 && b.box.h <= OPEN_LAPTOP.h ? 'laptop-open' : 'laptop-closed'
    case 'monitor-panel':
      return monitorOf(scene, b)?.mount === 'arm' ? 'monitor-arm' : 'monitor-panel'
    case 'desk-top':
    case 'tower':
    case 'mini':
    case 'monitor-stand':
    case 'chair':
    case 'keyboard':
    case 'mouse':
      return b.role
    case 'furniture':
    case 'rug':
    case 'wall-item':
      return furnitureModel(b.kind)
    case 'wall-feature':
      return b.feature && b.feature.kind !== 'other' ? b.feature.kind : null
    default:
      return null
  }
}

export function monitorOf(scene: Scene, b: SceneBox): SceneMonitor | undefined {
  return scene.workstations.find((ws) => ws.id === b.workstationId)?.monitors.find((m) => m.id === b.id)
}

function furnitureModel(kind: FurnitureKind | null): ModelKind | null {
  switch (kind) {
    case 'bed-single':
    case 'bed-double':
    case 'bed-queen':
    case 'bed-king':
      return 'bed'
    case null:
      return null
    default:
      return kind
  }
}

export function statusOverlay(status: CheckStatus | null): { color: string; opacity: number } | null {
  if (status === null || status === 'pass') {
    return null
  }
  return { color: STATUS_COLOURS[status], opacity: OVERLAY_OPACITY }
}
