import { rectRoom } from './walls'

/** The id of the wall's start corner. */
export type Wall = string
/** Whole degrees, 0–359, clockwise seen from above. */
export type Rotation = number

export interface Vec2 {
  x: number
  y: number
}

/** A room corner; `name` names the wall that runs from it to the next corner. */
export interface Corner {
  id: string
  name: string
  x: number
  y: number
}

export interface Room {
  /** Clockwise seen from above. */
  corners: Corner[]
  height: number
  floorTile?: { size: number }
  /** Colours are `#rrggbb`; missing means the usual one. */
  floorColor?: string
  wallColor?: string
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
  /** Two equal sliding panels; `opens` is the half that slides, 'start' being the one nearer the wall's start corner. */
  | { kind: 'patio'; id: string; wall: Wall; offset: number; width: number; height: number; opens: 'start' | 'end' }

export type Door = Extract<Opening, { kind: 'door' }>
export type Patio = Extract<Opening, { kind: 'patio' }>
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

export const WALL_FEATURE_LABEL: Record<WallFeature['kind'], string> = {
  socket: 'Socket',
  radiator: 'Radiator',
  switch: 'Switch',
  pipe: 'Pipe',
  other: 'Wall feature',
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
  | 'sofa'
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
  | 'coat-rack'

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
  color?: string
  wall?: { wall: Wall; offset: number; z: number }
}

export type DeskMaterial = 'chipboard' | 'plywood' | 'steel-frame'

export interface Desk {
  shape: 'rect' | 'L'
  width: number
  depth: number
  thickness: number
  height: number | { min: number; max: number }
  material: DeskMaterial
  /** The top's colour. */
  color?: string
  wing?: { side: 'left' | 'right'; length: number; depth: number }
  legs: {
    type: 'frame' | 'panel' | 'pedestal' | 'sitstand'
    width: number
    depth: number
    insetFromEnds: number
    offsetFromBack: number
    pattern?: 'solid' | 'holes'
  }
}

/** 'hdmi' = an HDMI port whose version the manufacturer doesn't publish. */
export type VideoPort = 'dp-1.2' | 'dp-1.4' | 'dp-2.1' | 'hdmi' | 'hdmi-1.4' | 'hdmi-2.0' | 'hdmi-2.1' | 'usb-c-dp-alt'

export interface MonitorSpec {
  label: string
  diagonalIn: number
  width: number
  panelHeight: number
  depthNoStand: number
  weightNoStand: number
  stand?: { baseW?: number; baseD: number; minTop: number; maxTop: number; weight: number }
  vesa?: string
  inputs: VideoPort[]
  resolution: [number, number]
  maxRefresh: number
  typicalWatts: number
  dpOutMst?: boolean
  usbcUpstream?: 'data' | 'video+power'
}

export const MAX_MONITOR_ANGLE = 60

export interface Monitor {
  id: string
  catalogueId?: string
  custom?: MonitorSpec
  mount: 'stand' | 'arm'
  orientation: 'landscape' | 'portrait'
  /** Whole degrees it is turned in towards the person, 0–60. Missing = straight. */
  angle?: number
}

export interface Computer {
  id: string
  kind: 'tower' | 'mini' | 'laptop'
  label: string
  w: number
  d: number
  h: number
  place: 'under-left' | 'under-right' | 'desk-left' | 'desk-right'
  laptopMode?: 'open' | 'closed-vertical'
  watts?: number
}

export interface UnderDeskUnit {
  id: string
  label: string
  w: number
  d: number
  h: number
  side: 'left' | 'right'
}

export interface Workstation {
  id: string
  label: string
  placement: { x: number; y: number; rotation: Rotation }
  desk: Desk
  monitors: Monitor[]
  monitorGroup: { centreOffset: number; setback: number }
  computers: Computer[]
  underDesk: UnderDeskUnit[]
  chair: { w: number; d: number; seatHeight: number } | null
  keyboard: { w: number; d: number; h: number } | null
  mouse: { w: number; d: number; h: number } | null
}

export interface Person {
  stature: number
  seatHeight: number
  eyeHeightOverride: number | null
  eyeBeyondDeskEdge: number
}

export interface PowerSettings {
  preset: '230v-16a' | '120v-15a' | 'custom'
  ratingW: number
}

export interface Layout {
  id: string
  name: string
  room: Room
  openings: Opening[]
  wallFeatures: WallFeature[]
  items: FurnitureItem[]
  workstations: Workstation[]
}

export function blankLayout(): Layout {
  return {
    id: 'blank',
    name: 'Blank room',
    room: rectRoom(300, 300, 250),
    openings: [
      { kind: 'door', id: 'door-1', wall: 'front', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' },
    ],
    wallFeatures: [],
    items: [],
    workstations: [],
  }
}
