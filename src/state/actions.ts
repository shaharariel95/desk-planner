import type { SnapOptions } from '../domain/snap'
import type { FurnitureItem, FurnitureKind, Layout, Opening, Room, Vec2 } from '../domain/model'
import type { Units } from '../domain/units'

export interface EditorState {
  layout: Layout
  selectedId: string | null
  units: Units
  snap: { grid: SnapOptions['grid']; edges: boolean }
}

export type ItemPatch = Partial<Omit<FurnitureItem, 'id' | 'kind'>>

type PatchOf<T> = T extends unknown ? Partial<Omit<T, 'id' | 'kind'>> : never
export type OpeningPatch = PatchOf<Opening>

export type Action =
  | { type: 'addItem'; kind: FurnitureKind; at: Vec2 }
  | { type: 'moveItem'; id: string; x: number; y: number }
  | { type: 'nudgeItem'; id: string; dx: number; dy: number }
  | { type: 'rotateItem'; id: string }
  | { type: 'updateItem'; id: string; patch: ItemPatch }
  | { type: 'removeItem'; id: string }
  | { type: 'updateRoom'; patch: Partial<Room> }
  | { type: 'addOpening'; opening: Opening }
  | { type: 'updateOpening'; id: string; patch: OpeningPatch }
  | { type: 'removeOpening'; id: string }
  | { type: 'select'; id: string | null }
  | { type: 'setUnits'; units: Units }
  | { type: 'setSnap'; patch: Partial<EditorState['snap']> }
