import type { Room, Vec2, Wall } from './model'

export interface WallFrame {
  start: Vec2
  dir: Vec2
  inward: Vec2
}

export function wallName(wall: Wall): string {
  return `${wall[0]?.toUpperCase() ?? ''}${wall.slice(1)} wall`
}

export function wallLength(room: Room, wall: Wall): number {
  if (wall === 'back' || wall === 'front') {
    return room.width
  }
  return room.depth
}

export function wallFrame(room: Room, wall: Wall): WallFrame {
  switch (wall) {
    case 'back':
      return { start: { x: 0, y: 0 }, dir: { x: 1, y: 0 }, inward: { x: 0, y: 1 } }
    case 'right':
      return { start: { x: room.width, y: 0 }, dir: { x: 0, y: 1 }, inward: { x: -1, y: 0 } }
    case 'front':
      return { start: { x: room.width, y: room.depth }, dir: { x: -1, y: 0 }, inward: { x: 0, y: -1 } }
    case 'left':
      return { start: { x: 0, y: room.depth }, dir: { x: 0, y: -1 }, inward: { x: 1, y: 0 } }
  }
}

export function pointOnWall(room: Room, wall: Wall, offset: number): Vec2 {
  const { start, dir } = wallFrame(room, wall)
  return { x: start.x + dir.x * offset, y: start.y + dir.y * offset }
}
