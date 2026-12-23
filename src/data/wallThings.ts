import type { Computer, Opening, WallFeature } from '../domain/model'

type ShapeOf<O> = O extends Opening ? Omit<O, 'id' | 'wall' | 'offset'> : never
export type OpeningShape = ShapeOf<Opening>

/** A new opening's size, by kind, as the Insert rail and room links add it. */
export const OPENING_DEFAULTS = {
  door: { kind: 'door', width: 80, height: 200, hinge: 'start', swing: 'in' },
  patio: { kind: 'patio', width: 180, height: 210, opens: 'start' },
  opening: { kind: 'opening', width: 90, height: 200 },
  window: { kind: 'window', width: 100, sill: 90, height: 120 },
} as const satisfies Record<Opening['kind'], OpeningShape>

export type FeatureShape = Omit<WallFeature, 'id' | 'wall' | 'offset' | 'height'> & { height: number | 'ceiling' }

export const FEATURE_DEFAULTS = {
  socket: { kind: 'socket', width: 8, z: 30, height: 8, protrusion: 1 },
  switch: { kind: 'switch', width: 8, z: 105, height: 8, protrusion: 1 },
  radiator: { kind: 'radiator', width: 100, z: 15, height: 60, protrusion: 10 },
  pipe: { kind: 'pipe', width: 4, z: 0, height: 'ceiling', protrusion: 4 },
} as const satisfies Record<Exclude<WallFeature['kind'], 'other'>, FeatureShape>

export type ComputerShape = Omit<Computer, 'id' | 'label'>

export const COMPUTER_DEFAULTS = {
  tower: { kind: 'tower', w: 20, d: 45, h: 45, place: 'under-right' },
  mini: { kind: 'mini', w: 12, d: 12, h: 5, place: 'desk-right' },
  laptop: { kind: 'laptop', w: 31, d: 22, h: 2, place: 'desk-right', laptopMode: 'open' },
} as const satisfies Record<Computer['kind'], ComputerShape>
