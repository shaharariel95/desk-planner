import type { Layout, Wall } from './model'
import { roomWalls } from './walls'

/** Kept clear of each corner, and the step between tries. */
export const CORNER_GAP = 20
const STEP = 5

export type WallBlocker = 'opening' | 'feature' | 'wall-item'

function taken(layout: Layout, wall: Wall, what: WallBlocker): [number, number][] {
  const openings = layout.openings.filter((o) => o.wall === wall).map((o): [number, number] => [o.offset, o.offset + o.width])
  const features = layout.wallFeatures.filter((f) => f.wall === wall).map((f): [number, number] => [f.offset, f.offset + f.width])
  const items = layout.items.flatMap((i): [number, number][] => (i.wall?.wall === wall ? [[i.wall.offset, i.wall.offset + i.w]] : []))
  if (what === 'opening') {
    return [...openings, ...features, ...items]
  }
  if (what === 'feature') {
    return [...openings, ...features]
  }
  return [...openings, ...items]
}

/** The first stretch of wall `width` long that nothing of the kinds `what` collides with already covers. */
export function findWallSpot(layout: Layout, width: number, what: WallBlocker, prefer: Wall | null): { wall: Wall; offset: number } | null {
  const walls = roomWalls(layout.room)
  const preferred = walls.filter((w) => w.id === prefer)
  for (const { id, length } of [...preferred, ...walls.filter((w) => w.id !== prefer)]) {
    const blocked = taken(layout, id, what)
    for (let offset = CORNER_GAP; offset + width <= length - CORNER_GAP; offset += STEP) {
      if (blocked.every(([a, b]) => offset + width <= a || offset >= b)) {
        return { wall: id, offset }
      }
    }
  }
  return null
}

/** As findWallSpot, but with no free stretch it falls back to the corner gap of the preferred or first wall. */
export function freeWallSpot(layout: Layout, width: number, what: WallBlocker, prefer: Wall | null): { wall: Wall; offset: number } {
  const walls = roomWalls(layout.room)
  return findWallSpot(layout, width, what, prefer) ?? { wall: walls.find((w) => w.id === prefer)?.id ?? walls[0]!.id, offset: CORNER_GAP }
}
