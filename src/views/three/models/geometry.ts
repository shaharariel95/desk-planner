/** Hole pattern of a panel leg: kept this far in from every edge, laid out on this pitch. */
const HOLE_MARGIN = 8
const HOLE_PITCH = 12
const HOLE_FILL = 0.32

/** Round holes through a panel leg, in cm: x across its depth from the centre, y up from the floor. */
export function panelHoles(depth: number, height: number): { x: number; y: number; r: number }[] {
  const innerX = depth - 2 * HOLE_MARGIN
  const innerY = height - 2 * HOLE_MARGIN
  if (innerX < HOLE_PITCH || innerY < HOLE_PITCH) {
    return []
  }
  const cols = Math.floor(innerX / HOLE_PITCH)
  const rows = Math.floor(innerY / HOLE_PITCH)
  const stepX = innerX / cols
  const stepY = innerY / rows
  const r = Math.min(stepX, stepY) * HOLE_FILL
  const holes: { x: number; y: number; r: number }[] = []
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      holes.push({ x: -innerX / 2 + stepX * (i + 0.5), y: HOLE_MARGIN + stepY * (j + 0.5), r })
    }
  }
  return holes
}
