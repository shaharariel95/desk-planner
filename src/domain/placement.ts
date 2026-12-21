import type { Layout, Wall } from './model'
import { resolveScene } from './scene/resolveScene'
import type { Scene, SceneRole } from './scene/types'
import { roomWalls, type WallInfo } from './walls'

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
/** Where a thing hangs: from `z` up `h`, standing `depth` out from the wall. */
export interface WallBand {
  z: number
  h: number
  depth: number
}

/** The stretches of `wall` covered by floor things that stand at it and reach into the band's heights. */
function standingAt(scene: Scene, wall: WallInfo, band: WallBand): [number, number][] {
  return scene.boxes
    .filter((b) => !NOT_STANDING.has(b.role) && b.box.z < band.z + band.h && b.box.z + b.box.h > band.z)
    .flatMap((b): [number, number][] => {
      const rel = b.shape.map((p) => ({ x: p.x - wall.start.x, y: p.y - wall.start.y }))
      const out = Math.min(...rel.map((p) => p.x * wall.inward.x + p.y * wall.inward.y))
      const along = rel.map((p) => p.x * wall.dir.x + p.y * wall.dir.y)
      const [from, to] = [Math.min(...along), Math.max(...along)]
      return out < band.depth && to > 0 && from < wall.length ? [[from, to]] : []
    })
}

const NOT_STANDING: ReadonlySet<SceneRole> = new Set(['rug', 'wall-item', 'wall-feature'])

export function findWallSpot(
  layout: Layout,
  width: number,
  what: WallBlocker,
  prefer: Wall | null,
  band?: WallBand,
): { wall: Wall; offset: number } | null {
  const walls = roomWalls(layout.room)
  const scene = band ? resolveScene(layout) : null
  const preferred = walls.filter((w) => w.id === prefer)
  for (const wall of [...preferred, ...walls.filter((w) => w.id !== prefer)]) {
    const { id, length } = wall
    const blocked = [...taken(layout, id, what), ...(scene && band ? standingAt(scene, wall, band) : [])]
    for (let offset = CORNER_GAP; offset + width <= length - CORNER_GAP; offset += STEP) {
      if (blocked.every(([a, b]) => offset + width <= a || offset >= b)) {
        return { wall: id, offset }
      }
    }
  }
  return null
}

/** As findWallSpot, but with no free stretch it falls back to the corner gap of the preferred or first wall. */
export function freeWallSpot(layout: Layout, width: number, what: WallBlocker, prefer: Wall | null, band?: WallBand): { wall: Wall; offset: number } {
  const walls = roomWalls(layout.room)
  return findWallSpot(layout, width, what, prefer, band) ??{ wall: walls.find((w) => w.id === prefer)?.id ?? walls[0]!.id, offset: CORNER_GAP }
}
