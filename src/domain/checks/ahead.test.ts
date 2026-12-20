import { describe, expect, it } from 'vitest'
import { quadCentre, turnedBounds, turnedRect, type Quad } from '../geometry/shape'
import type { Rotation } from '../model'
import type { Scene } from '../scene/types'
import { rectRoom } from '../walls'
import { aheadDistance, facingOf, frontEdgeOf, wallDistance } from './ahead'
import { lRoom } from './testLayouts'

const room = { room: rectRoom(300, 300, 250) } as Scene

function wardrobe(angle: Rotation): Quad {
  return turnedRect({ x: 50, y: 50, ...turnedBounds(100, 60, angle) }, 100, 60, angle)
}

function box(x: number, y: number, w: number, d: number): Quad {
  return turnedRect({ x, y, w, d }, w, d, 0)
}

describe('ahead of a front edge', () => {
  it.each([
    [0, box(60, 150, 20, 20), 40, 190],
    [90, box(0, 60, 20, 20), 30, 50],
    [180, box(60, 0, 20, 20), 30, 50],
    [270, box(150, 60, 20, 20), 40, 190],
  ] as [Rotation, Quad, number, number][])('matches today at %i°', (angle, obstacle, ahead, toWall) => {
    const front = frontEdgeOf(wardrobe(angle))
    expect(aheadDistance(front, facingOf(angle), obstacle)).toBe(ahead)
    expect(wallDistance(room, front, facingOf(angle))).toBe(toWall)
  })

  it('measures ahead of a 45° wardrobe', () => {
    const w = wardrobe(45)
    const facing = facingOf(45)
    const c = quadCentre(w)
    const along = 30 + 30 + 10
    const centre = { x: c.x + facing.x * along, y: c.y + facing.y * along }
    const b = turnedBounds(40, 20, 45)
    const obstacle = turnedRect({ x: centre.x - b.w / 2, y: centre.y - b.d / 2, ...b }, 40, 20, 45)
    expect(aheadDistance(frontEdgeOf(w), facing, obstacle)).toBeCloseTo(30, 9)
  })

  it('measures to the inner wall of an L, not to its bounds', () => {
    const w = turnedRect({ x: 20, y: 170, ...turnedBounds(100, 60, 270) }, 100, 60, 270)
    const l = { room: lRoom() } as Scene
    expect(wallDistance(l, frontEdgeOf(w), facingOf(270))).toBeCloseTo(70, 9)
  })

  it('ignores items beside or behind a turned front', () => {
    const w = wardrobe(45)
    const facing = facingOf(45)
    const c = quadCentre(w)
    const side = { x: facing.y, y: -facing.x }
    const at = (dx: number, dy: number) => box(c.x + dx - 5, c.y + dy - 5, 10, 10)
    expect(aheadDistance(frontEdgeOf(w), facing, at(side.x * 120 + facing.x * 60, side.y * 120 + facing.y * 60))).toBeNull()
    expect(aheadDistance(frontEdgeOf(w), facing, at(-facing.x * 80, -facing.y * 80))).toBeNull()
  })
})
