import type { Room, Wall } from '../model'
import { wallRefOf } from '../walls'

export function doorLabel(room: Room, wall: Wall): string {
  return `Door on ${wallRefOf(room, wall)}`
}

export function openingLabel(room: Room, wall: Wall): string {
  return `Opening on ${wallRefOf(room, wall)}`
}

export function patioLabel(room: Room, wall: Wall): string {
  return `Patio door on ${wallRefOf(room, wall)}`
}

/** For a label inside a sentence: lowers only the first letter, so "Wall 4" keeps its capital. */
export function lowerFirst(text: string): string {
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`
}

export function round(value: number, digits = 0): number {
  const f = 10 ** digits
  return Math.round(value * f) / f
}
