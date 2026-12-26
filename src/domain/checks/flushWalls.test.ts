import { describe, expect, it } from 'vitest'
import { FURNITURE_LIBRARY } from '../../data/furniture'
import { resolveScene } from '../scene/resolveScene'
import { expandSpec } from '../spec/expandSpec'
import { collisionChecks } from './collisions'

/** A hexagon whose walls run at angles that aren't whole degrees. */
function hexagon(turn: number): { corners: number[][] } {
  const corner = (i: number): number[] => {
    const a = ((turn + i * 60) * Math.PI) / 180
    return [Math.round((700 + 600 * Math.cos(a)) * 10) / 10, Math.round((700 + 600 * Math.sin(a)) * 10) / 10]
  }
  return { corners: Array.from({ length: 6 }, (_, i) => corner(i)) }
}

function failures(spec: object): string[] {
  const made = expandSpec(spec)
  if (!made.ok) {
    throw new Error(made.error)
  }
  return collisionChecks(resolveScene(made.layout))
    .filter((c) => c.status === 'fail')
    .map((c) => `${c.title}: ${c.value}`)
}

const TURNS = [0.5, 7.3, 13.5, 21.7, 30.49, 44.5, 58.9]
const WALLS = [1, 2, 3, 4, 5, 6].map((n) => `Wall ${n}`)

describe('things flush against angled walls', () => {
  it.each(FURNITURE_LIBRARY.map((t) => t.kind))('never fails a %s', (kind) => {
    for (const turn of TURNS) {
      const items = WALLS.map((wall) => ({ kind, wall }))
      expect(failures({ room: hexagon(turn), items })).toEqual([])
    }
  })

  it('never fails a wide desk, or things side by side', () => {
    for (const turn of TURNS) {
      const room = hexagon(turn)
      expect(failures({ room, desks: WALLS.map((wall) => ({ wall, width: 220, monitors: [27, 27] })) })).toEqual([])
      const beds = WALLS.map((wall, i) => ({ id: `bed${i}`, kind: 'bed', wall }))
      const tables = beds.flatMap((b) => [
        { kind: 'nightstand', beside: b.id, side: 'left' },
        { kind: 'nightstand', beside: b.id, side: 'right' },
      ])
      expect(failures({ room, items: [...beds, ...tables] })).toEqual([])
    }
  })

  it('never fails a wardrobe that ends where a doorway starts', () => {
    for (const turn of TURNS) {
      const doors = WALLS.map((wall) => ({ wall, at: 200 }))
      const items = WALLS.map((wall) => ({ kind: 'wardrobe', wall, at: 100 }))
      expect(failures({ room: hexagon(turn), doors, items })).toEqual([])
    }
  })

  it('still fails 2 cm past a wall and 2 cm into a neighbour', () => {
    const room = { width: 400, depth: 400 }
    expect(failures({ room, items: [{ kind: 'bookshelf', wall: 'back', gap: -2 }] })).toEqual(['Bookshelf is outside the room: 2'])
    const pair = [
      { kind: 'bookshelf', id: 'a', label: 'Left', wall: 'back', at: 0 },
      { kind: 'bookshelf', id: 'b', label: 'Right', wall: 'back', at: 78 },
    ]
    expect(failures({ room, items: pair })).toEqual(['Left overlaps Right: 2'])
  })
})
