import { pointInPolygon, roomPolygon } from './geometry/polygon'
import { pointInQuad, quadCentre, type Quad } from './geometry/shape'
import type { Vec2, Wall } from './model'
import type { Scene, SceneBox } from './scene/types'
import { roomBounds, wallFrame } from './walls'

/** The side of a square (cm), unless the room is so big that it would need more than `MAX_SQUARES` across. */
const SQUARE = 20
const MAX_SQUARES = 40

const FLOOR = '.'
const WALL = '#'
const WAY_IN = '/'
const WINDOW = '='
const OTHER = '*'
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz123456789']

export const MAP_SYMBOLS = `${WALL} wall or outside, ${WAY_IN} door or doorway, ${WINDOW} window, ${FLOOR} free floor`

interface Thing {
  label: string
  shape: Quad
  area: number
}

function thingOf(scene: Scene, { role, label, shape, box, workstationId }: SceneBox): Thing[] {
  const thing = { shape, area: box.w * box.d }
  if (role === 'furniture') {
    return [{ ...thing, label }]
  }
  const desk = scene.workstations.find((ws) => ws.id === workstationId)?.label
  if (desk === undefined || (role !== 'desk-top' && role !== 'chair')) {
    return []
  }
  return [{ ...thing, label: role === 'chair' ? `Chair at ${desk}` : desk }]
}

/** A letter for each label, from the label itself where one is free. */
function lettersFor(labels: Iterable<string>): Map<string, string> {
  const free = new Set(LETTERS)
  const letters = new Map<string, string>()
  for (const label of labels) {
    const letter = [...label.toUpperCase()].find((c) => free.has(c)) ?? [...free][0] ?? OTHER
    free.delete(letter)
    letters.set(label, letter)
  }
  return letters
}

/** The room from above as rows of characters, back wall first, then a line that says what each letter is. */
export function textMap(scene: Scene): string[] {
  const { room } = scene
  const bounds = roomBounds(room)
  const square = Math.max(SQUARE, bounds.w / MAX_SQUARES, bounds.d / MAX_SQUARES)
  const cols = Math.max(1, Math.round(bounds.w / square))
  const rows = Math.max(1, Math.round(bounds.d / square))
  const size = { x: bounds.w / cols, y: bounds.d / rows }
  const polygon = roomPolygon(room)
  // One extra square on every side holds the walls, so column 0 is just outside the room.
  const centre = (col: number, row: number): Vec2 => ({ x: bounds.x + (col - 0.5) * size.x, y: bounds.y + (row - 0.5) * size.y })
  const colAt = (x: number): number => Math.floor((x - bounds.x) / size.x) + 1
  const rowAt = (y: number): number => Math.floor((y - bounds.y) / size.y) + 1
  const grid: string[][] = Array.from({ length: rows + 2 }, (_r, row) =>
    Array.from({ length: cols + 2 }, (_c, col) => (pointInPolygon(centre(col, row), polygon) ? FLOOR : WALL)),
  )
  const mark = (col: number, row: number, symbol: string): void => {
    if (grid[row]?.[col] !== undefined) {
      grid[row][col] = symbol
    }
  }

  const things = scene.boxes.flatMap((b) => thingOf(scene, b)).sort((a, b) => b.area - a.area)
  const letters = lettersFor(new Set(things.map((t) => t.label)))
  for (const { label, shape } of things) {
    const letter = letters.get(label)!
    const xs = shape.map((p) => p.x)
    const ys = shape.map((p) => p.y)
    for (let row = Math.max(1, rowAt(Math.min(...ys))); row <= Math.min(rows, rowAt(Math.max(...ys))); row++) {
      for (let col = Math.max(1, colAt(Math.min(...xs))); col <= Math.min(cols, colAt(Math.max(...xs))); col++) {
        if (pointInQuad(centre(col, row), shape)) {
          mark(col, row, letter)
        }
      }
    }
    // Something thinner than a square can miss every square's centre.
    const middle = quadCentre(shape)
    mark(colAt(middle.x), rowAt(middle.y), letter)
  }

  const opening = (wall: Wall, from: Vec2, to: Vec2, symbol: string): void => {
    const { inward } = wallFrame(room, wall)
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / Math.min(size.x, size.y) - 0.01)
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      const x = from.x + (to.x - from.x) * t - (inward.x * size.x) / 2
      const y = from.y + (to.y - from.y) * t - (inward.y * size.y) / 2
      mark(colAt(x), rowAt(y), symbol)
    }
  }
  scene.windows.forEach((w) => opening(w.wall, w.from, w.to, WINDOW))
  scene.doors.forEach(({ wall, hinge, closedDir, width }) =>
    opening(wall, hinge, { x: hinge.x + closedDir.x * width, y: hinge.y + closedDir.y * width }, WAY_IN),
  )
  const waysThrough = [...scene.passages, ...scene.patios]
  waysThrough.forEach((p) => opening(p.wall, p.from, p.to, WAY_IN))

  const named = [...letters].filter(([, letter]) => letter !== OTHER)
  const others = letters.size - named.length
  const key = [
    ...named.map(([label, letter]) => `${letter} = ${label}`),
    ...(others > 0 ? [`${OTHER} = other things`] : []),
  ]
  return [...grid.map((line) => line.join(' ')), ...(key.length > 0 ? [key.join(', ')] : [])]
}
