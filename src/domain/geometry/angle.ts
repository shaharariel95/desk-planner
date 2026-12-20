import type { Rotation } from '../model'

export function normaliseAngle(deg: number): Rotation {
  const whole = Math.round(deg)
  return ((whole % 360) + 360) % 360
}

function rightAngleIndex(deg: number): number | null {
  if (!Number.isInteger(deg) || deg % 90 !== 0) {
    return null
  }
  return normaliseAngle(deg) / 90
}

export function cosDeg(deg: number): number {
  const quarter = rightAngleIndex(deg)
  if (quarter !== null) {
    return [1, 0, -1, 0][quarter]!
  }
  return Math.cos((deg * Math.PI) / 180)
}

export function sinDeg(deg: number): number {
  const quarter = rightAngleIndex(deg)
  if (quarter !== null) {
    return [0, 1, 0, -1][quarter]!
  }
  return Math.sin((deg * Math.PI) / 180)
}

export function nextAngle(from: Rotation, step: 90 | 15): Rotation {
  return normaliseAngle((Math.floor(from / step) + 1) * step)
}
