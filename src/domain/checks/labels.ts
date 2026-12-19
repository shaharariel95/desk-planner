import type { Wall } from '../model'

export function doorLabel(wall: Wall): string {
  return `Door on the ${wall} wall`
}

export function round(value: number, digits = 0): number {
  const f = 10 ** digits
  return Math.round(value * f) / f
}
