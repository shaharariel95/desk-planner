/** Hole pattern of a panel leg: kept this far in from every edge, laid out on this pitch. */
const HOLE_MARGIN = 8
const HOLE_PITCH = 12
const HOLE_FILL = 0.32

/** Keys narrower or shallower than this aren't drawn at all. */
const MIN_KEY = 0.5
const KEY_FILL = 0.84
/** Keys kept at each end of the bottom row, either side of the space bar. */
const ROW_END_KEYS = 3

/** Key tops on a board, in cm from its centre: a grid whose bottom row has a space bar in place of its middle keys. */
export function keyGrid(w: number, d: number, cols: number, rows: number): { x: number; z: number; w: number; d: number }[] {
  const kw = w / cols
  const kd = d / rows
  if (kw < MIN_KEY || kd < MIN_KEY) {
    return []
  }
  const keys: { x: number; z: number; w: number; d: number }[] = []
  for (let r = 0; r < rows; r++) {
    const z = -d / 2 + kd * (r + 0.5)
    const last = r === rows - 1
    for (let c = 0; c < cols; c++) {
      if (last && c >= ROW_END_KEYS && c < cols - ROW_END_KEYS) {
        continue
      }
      keys.push({ x: -w / 2 + kw * (c + 0.5), z, w: kw * KEY_FILL, d: kd * KEY_FILL })
    }
    if (last && cols > 2 * ROW_END_KEYS) {
      keys.push({ x: 0, z, w: kw * (cols - 2 * ROW_END_KEYS) - kw * (1 - KEY_FILL), d: kd * KEY_FILL })
    }
  }
  return keys
}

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

/** Seat width above which a sofa gets a third seat cushion. */
const THREE_SEATER = 160

export function sofaSeats(innerWidth: number): number {
  return innerWidth > THREE_SEATER ? 3 : 2
}

const SHELF_PITCH = 35
const DRAWER_PITCH = 18
const RADIATOR_PITCH = 6
const TWO_DOORS_FROM = 60
const TWO_PILLOWS_FROM = 120
const BOOK_WIDTHS = [3, 4.5, 2.5, 3.5, 5, 2.5, 4, 3]
/** Book heights as a share of the shelf gap, repeating along the row. */
export const BOOK_HEIGHTS = [0.8, 0.95, 0.7, 0.85, 1, 0.75, 0.9]

export function shelfCount(span: number): number {
  return Math.max(1, Math.round(span / SHELF_PITCH))
}

export function drawerCount(height: number): number {
  return Math.max(1, Math.round(height / DRAWER_PITCH))
}

/** One radiator column every 6 cm of width. */
export function radiatorColumns(width: number): number {
  return Math.max(1, Math.floor(width / RADIATOR_PITCH))
}

export function pillowCount(width: number): number {
  return width >= TWO_PILLOWS_FROM ? 2 : 1
}

export function wardrobeDoors(width: number): number {
  return width >= TWO_DOORS_FROM ? 2 : 1
}

export function bookRow(length: number): { x: number; w: number }[] {
  const out: { x: number; w: number }[] = []
  let x = 0
  for (let i = 0; length - x >= 1; i++) {
    const w = Math.min(BOOK_WIDTHS[i % BOOK_WIDTHS.length] ?? 3, length - x)
    out.push({ x, w })
    x += w
  }
  return out
}

export const COAT_HOOKS = 5
export const COATS = [
  { hook: 0, length: 78, color: '#7a5c48' },
  { hook: 2, length: 66, color: '#2f3e4e' },
  { hook: 4, length: 84, color: '#5c6650' },
]
