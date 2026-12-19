import type { Box3 } from '../geometry/box'
import type { Room, Vec2, Wall } from '../model'

export type SceneRole = 'furniture' | 'rug' | 'wall-item' | 'wall-feature'

export interface SceneBox {
  id: string
  sourceId: string
  role: SceneRole
  label: string
  box: Box3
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
}

export interface Scene {
  room: Room
  boxes: SceneBox[]
  doors: SceneDoor[]
  windows: SceneWindow[]
  passages: ScenePassage[]
}
