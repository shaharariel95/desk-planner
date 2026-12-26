import type { SnapOptions } from '../domain/snap'
import type {
  Computer,
  FurnitureItem,
  FurnitureKind,
  Layout,
  Monitor,
  Opening,
  Person,
  PowerSettings,
  Room,
  UnderDeskUnit,
  Vec2,
  Wall,
  WallFeature,
  Workstation,
} from '../domain/model'
import type { Units } from '../domain/units'

export type RoomPatch = Partial<Pick<Room, 'height' | 'floorTile' | 'floorColor' | 'wallColor'>>

export interface CompareState {
  other: Layout
  ghost: boolean
  originalName: string
  showingBefore: boolean
}

export interface EditorState {
  layout: Layout
  selectedId: string | null
  units: Units
  snap: { grid: SnapOptions['grid']; edges: boolean }
  person: Person
  power: PowerSettings
  compare: CompareState | null
  /** The plan shows corner handles; a view setting, never saved. */
  editingRoom: boolean
  /** The wall picked on the plan, never set together with `selectedId`; never saved. */
  selectedWall: Wall | null
}

export type WorkstationPatch = Partial<Pick<Workstation, 'label' | 'desk' | 'monitorGroup' | 'chair' | 'keyboard' | 'mouse'>>
export type MonitorPatch = Partial<Omit<Monitor, 'id'>>
export type ComputerPatch = Partial<Omit<Computer, 'id'>>
export type UnderDeskPatch = Partial<Omit<UnderDeskUnit, 'id'>>

export type ItemPatch = Partial<Omit<FurnitureItem, 'id' | 'kind'>>

type PatchOf<T> = T extends unknown ? Partial<Omit<T, 'id' | 'kind'>> : never
export type OpeningPatch = PatchOf<Opening>
export type WallFeaturePatch = Partial<Omit<WallFeature, 'id'>>

export type Action =
  | { type: 'addItem'; kind: FurnitureKind; at: Vec2; mount?: { wall: Wall; offset: number } }
  | { type: 'moveItem'; id: string; x: number; y: number }
  | { type: 'nudgeItem'; id: string; dx: number; dy: number }
  | { type: 'rotateItem'; id: string; step: 90 | 15 }
  | { type: 'turnItem'; id: string; rotation: number; gesture?: string }
  | { type: 'updateItem'; id: string; patch: ItemPatch }
  | { type: 'removeItem'; id: string }
  | { type: 'updateRoom'; patch: RoomPatch }
  | { type: 'moveCorner'; id: string; to: Vec2; gesture?: string }
  | { type: 'setWallLength'; wall: Wall; length: number }
  | { type: 'setCornerAngle'; wall: Wall; angle: number }
  | { type: 'splitWall'; wall: Wall }
  | { type: 'removeCorner'; id: string }
  | { type: 'slideMount'; id: string; offset: number; gesture?: string }
  | { type: 'moveWall'; wall: Wall; through: Vec2; gesture?: string }
  /** Puts back the plan from before a live drag; only the history acts on it. */
  | { type: 'cancelGesture'; gesture: string }
  | { type: 'setEditingRoom'; on: boolean }
  | { type: 'addOpening'; opening: Opening }
  | { type: 'updateOpening'; id: string; patch: OpeningPatch }
  | { type: 'removeOpening'; id: string }
  | { type: 'addWallFeature'; feature: WallFeature }
  | { type: 'updateWallFeature'; id: string; patch: WallFeaturePatch }
  | { type: 'removeWallFeature'; id: string }
  | { type: 'select'; id: string | null }
  | { type: 'selectWall'; wall: Wall | null }
  | { type: 'setUnits'; units: Units }
  | { type: 'setSnap'; patch: Partial<EditorState['snap']> }
  | { type: 'addWorkstation'; at: Vec2 }
  | { type: 'moveWorkstation'; id: string; x: number; y: number }
  | { type: 'nudgeWorkstation'; id: string; dx: number; dy: number }
  | { type: 'rotateWorkstation'; id: string; step: 90 | 15 }
  | { type: 'turnWorkstation'; id: string; rotation: number; gesture?: string }
  | { type: 'updateWorkstation'; id: string; patch: WorkstationPatch }
  | { type: 'removeWorkstation'; id: string }
  | { type: 'addMonitor'; workstationId: string; monitor: Monitor }
  | { type: 'updateMonitor'; workstationId: string; id: string; patch: MonitorPatch }
  | { type: 'removeMonitor'; workstationId: string; id: string }
  | { type: 'addComputer'; workstationId: string; computer: Computer }
  | { type: 'updateComputer'; workstationId: string; id: string; patch: ComputerPatch }
  | { type: 'removeComputer'; workstationId: string; id: string }
  | { type: 'addUnderDesk'; workstationId: string; unit: UnderDeskUnit }
  | { type: 'updateUnderDesk'; workstationId: string; id: string; patch: UnderDeskPatch }
  | { type: 'removeUnderDesk'; workstationId: string; id: string }
  | { type: 'updatePerson'; patch: Partial<Person> }
  | { type: 'setPower'; patch: Partial<PowerSettings> }
  | { type: 'startCompare' }
  | { type: 'switchLayout' }
  | { type: 'endCompare' }
  | { type: 'setGhost'; on: boolean }
  | { type: 'replacePlan'; layout: Layout; person?: Person; power?: PowerSettings; compareWith?: Layout; compare?: CompareState | null }
  | { type: 'renameLayout'; name: string }
