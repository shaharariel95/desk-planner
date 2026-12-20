import type { Room, Wall } from '../domain/model'
import { roomWalls, wallRef } from '../domain/walls'

export function wallOptions(room: Room): { value: Wall; label: string }[] {
  return roomWalls(room).map((w) => ({ value: w.id, label: w.name }))
}

/** The wall that meets `wall` at its start or end corner, as a sentence names it: "the left wall". */
export function neighbourRef(room: Room, wall: Wall, end: 'start' | 'end'): string {
  const walls = roomWalls(room)
  const i = walls.findIndex((w) => w.id === wall)
  const step = end === 'start' ? -1 : 1
  return wallRef(walls[(i + step + walls.length) % walls.length]!.name)
}
