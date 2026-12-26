import type { Box2, Box3 } from '../geometry/box'
import type { Quad } from '../geometry/shape'
import type { Desk, FurnitureKind, Monitor, Person, Room, Rotation, Vec2, Wall, WallFeature } from '../model'

export type WorkstationRole =
  | 'desk-top'
  | 'leg'
  | 'tower'
  | 'mini'
  | 'laptop'
  | 'monitor-panel'
  | 'monitor-stand'
  | 'chair'
  | 'under-desk'
  | 'keyboard'
  | 'mouse'

export type SceneRole = 'furniture' | 'rug' | 'wall-item' | 'wall-feature' | WorkstationRole

export interface SceneBox {
  id: string
  sourceId: string
  role: SceneRole
  label: string
  kind: FurnitureKind | null
  color?: string
  /** The straight box around `shape`, with its height. */
  box: Box3
  shape: Quad
  angle: Rotation
  workstationId?: string
  /** Floor furniture: which way its front faces. */
  rotation?: Rotation
  /** Wall items and wall features: the wall they hang on. */
  wall?: Wall
  feature?: { kind: WallFeature['kind']; wall: Wall }
}

export interface LocalPart {
  id: string
  sourceId: string
  role: WorkstationRole
  label: string
  /** Local coordinates: x along the desk from its left end seen from the chair, y from the back edge toward the user. */
  box: Box3
  /** Degrees the box is turned about its own centre, clockwise from above. */
  turn?: number
  watts?: number
  kg?: number
}

export interface SceneMonitor {
  id: string
  label: string
  diagonalIn: number
  /** The panel before its turn. */
  panel: Box3
  /** Degrees the panel is turned about its own centre: positive on the right, negative on the left. */
  turn: number
  mount: Monitor['mount']
  stand: { minTop: number; maxTop: number } | null
  standAssumed: boolean
  kg: number
  watts: number
}

export interface SceneWorkstation {
  id: string
  label: string
  footprint: Box2
  shape: Quad
  rotation: Rotation
  desk: {
    width: number
    depth: number
    thickness: number
    topZ: number
    minTopZ: number
    maxTopZ: number
    material: Desk['material']
    shape: Desk['shape']
    legs: { type: Desk['legs']['type']; pattern: 'solid' | 'holes' }
  }
  parts: LocalPart[]
  supports: number[]
  monitors: SceneMonitor[]
  /** Where the person sits, along the desk from its left end. */
  seat: number
  chair: Box3 | null
}

export interface SceneDoor {
  id: string
  wall: Wall
  hinge: Vec2
  closedDir: Vec2
  openDir: Vec2
  width: number
  height: number
  swing: 'in' | 'out'
}

export interface SceneWindow {
  id: string
  wall: Wall
  from: Vec2
  to: Vec2
  sill: number
  height: number
}

export interface ScenePassage {
  id: string
  wall: Wall
  from: Vec2
  to: Vec2
  height: number
}

/** `clearFrom`–`clearTo` is the half that slides open. */
export interface ScenePatio {
  id: string
  wall: Wall
  from: Vec2
  to: Vec2
  height: number
  clearFrom: Vec2
  clearTo: Vec2
}

export interface Scene {
  room: Room
  boxes: SceneBox[]
  doors: SceneDoor[]
  windows: SceneWindow[]
  passages: ScenePassage[]
  patios: ScenePatio[]
  workstations: SceneWorkstation[]
  person: Person
}
