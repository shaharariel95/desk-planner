import { normaliseAngle } from './geometry/angle'
import type { Room, Rotation, Vec2, Wall } from './model'

export const MIN_WALL = 20
export const MAX_CORNERS = 24

export interface WallFrame {
  start: Vec2
  dir: Vec2
  inward: Vec2
}

export interface WallInfo extends WallFrame {
  id: Wall
  name: string
  index: number
  end: Vec2
  length: number
}

export function rectRoom(width: number, depth: number, height: number): Room {
  return {
    corners: [
      { id: 'back', name: 'Back wall', x: 0, y: 0 },
      { id: 'right', name: 'Right wall', x: width, y: 0 },
      { id: 'front', name: 'Front wall', x: width, y: depth },
      { id: 'left', name: 'Left wall', x: 0, y: depth },
    ],
    height,
  }
}

export function roomBounds(room: Room): { x: number; y: number; w: number; d: number } {
  const xs = room.corners.map((c) => c.x)
  const ys = room.corners.map((c) => c.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, d: Math.max(...ys) - y }
}

export function roomWalls(room: Room): WallInfo[] {
  const { corners } = room
  return corners.map((c, index) => {
    const next = corners[(index + 1) % corners.length]!
    const length = Math.hypot(next.x - c.x, next.y - c.y)
    // `+ 0` turns -0 into 0 so frames compare cleanly
    const dir = { x: (next.x - c.x) / length + 0, y: (next.y - c.y) / length + 0 }
    return {
      id: c.id,
      name: c.name,
      index,
      start: { x: c.x, y: c.y },
      end: { x: next.x, y: next.y },
      dir,
      inward: { x: -dir.y + 0, y: dir.x + 0 },
      length,
    }
  })
}

/** Four corners whose walls all run along the grid. */
export function isRectangle(room: Room): boolean {
  if (room.corners.length !== 4) {
    return false
  }
  return roomWalls(room).every((w, i, all) => {
    const next = all[(i + 1) % all.length]!
    return (w.dir.x === 0 || w.dir.y === 0) && w.dir.x * next.dir.x + w.dir.y * next.dir.y === 0
  })
}

export function wallInfo(room: Room, wall: Wall): WallInfo {
  const found = roomWalls(room).find((w) => w.id === wall)
  if (!found) {
    throw new Error(`No wall ${wall} in this room`)
  }
  return found
}

export function wallName(room: Room, wall: Wall): string {
  return wallInfo(room, wall).name
}

/** A wall's name inside a phrase: "Back wall" reads "back wall", "Wall 4" stays "Wall 4". */
export function wallNoun(name: string): string {
  if (name.endsWith(' wall')) {
    return `${name.charAt(0).toLowerCase()}${name.slice(1)}`
  }
  return name
}

/** How a sentence names a wall: "Back wall" reads "the back wall", "Wall 4" stays "Wall 4". */
export function wallRef(name: string): string {
  if (name.endsWith(' wall')) {
    return `the ${wallNoun(name)}`
  }
  return name
}

/** The sentence form of a wall of this room, by id. */
export function wallRefOf(room: Room, wall: Wall): string {
  return wallRef(wallName(room, wall))
}

export function wallLength(room: Room, wall: Wall): number {
  return wallInfo(room, wall).length
}

export function wallFrame(room: Room, wall: Wall): WallFrame {
  const { start, dir, inward } = wallInfo(room, wall)
  return { start, dir, inward }
}

/** The wall's direction as a whole-degree angle, clockwise from the +x axis. */
export function wallBearing(room: Room, wall: Wall): Rotation {
  const { dir } = wallFrame(room, wall)
  return normaliseAngle(Math.round((Math.atan2(dir.y, dir.x) * 180) / Math.PI))
}

export function pointOnWall(room: Room, wall: Wall, offset: number): Vec2 {
  const { start, dir } = wallFrame(room, wall)
  return { x: start.x + dir.x * offset, y: start.y + dir.y * offset }
}
