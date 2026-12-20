const CM_PER_M = 100

/** One three.js unit is one metre. */
export const M = 1 / CM_PER_M

export type Triple = [number, number, number]

/** Domain (x, y into the room, z up) is left-handed; swapping y and z gives three.js's right-handed Y-up frame without mirroring. */
export function toThree(p: { x: number; y: number; z: number }): Triple {
  return [p.x / CM_PER_M, p.z / CM_PER_M, p.y / CM_PER_M]
}

export function metres(cm: number): number {
  return cm / CM_PER_M
}
