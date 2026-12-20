import { describe, expect, it } from 'vitest'
import { runChecks } from '../../domain/checks/runChecks'
import { testItem } from '../../domain/checks/testLayouts'
import { blankLayout, type Layout } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { wallFrame } from '../../domain/walls'
import { floorPlane, sceneMeshes, wallPlanes } from './meshes'
import { M, toThree } from './space'

function cross(a: number[], b: number[]): number[] {
  const [a0 = 0, a1 = 0, a2 = 0] = a
  const [b0 = 0, b1 = 0, b2 = 0] = b
  return [a1 * b2 - a2 * b1, a2 * b0 - a0 * b2, a0 * b1 - a1 * b0]
}

const room = (patch: Partial<Layout> = {}): Layout => ({ ...blankLayout(), openings: [], ...patch })

describe('space', () => {
  it('maps the plan without mirroring', () => {
    const east = toThree({ x: 100, y: 0, z: 0 })
    const up = toThree({ x: 0, y: 0, z: 100 })
    const south = toThree({ x: 0, y: 100, z: 0 })
    expect(cross(east, up)).toEqual(south)
  })
})

describe('sceneMeshes', () => {
  it('turns a box into a centred mesh in metres', () => {
    const scene = resolveScene(room({ items: [testItem({ id: 'w', x: 10, y: 20, w: 100, d: 60, h: 200 })] }))
    expect(sceneMeshes(scene, [])).toEqual([
      { id: 'w', sourceId: 'w', tone: 'furniture', position: [0.6, 1, 0.5], size: [1, 2, 0.6], status: null },
    ])
  })

  it('tints a failing item', () => {
    const scene = resolveScene(room({ items: [testItem({ id: 'a', w: 100, d: 60 }), testItem({ id: 'b', x: 50, w: 100, d: 60 })] }))
    expect(sceneMeshes(scene, runChecks(scene)).map((m) => m.status)).toEqual(['fail', 'fail'])
  })
})

describe('wallPlanes', () => {
  it('gives each wall an inward-facing plane', () => {
    const scene = resolveScene(room())
    for (const wall of ['back', 'right', 'front', 'left'] as const) {
      const plane = wallPlanes(scene).find((p) => p.id.startsWith(wall))
      const { inward } = wallFrame(scene.room, wall)
      expect(Math.sin(plane?.rotationY ?? NaN)).toBeCloseTo(inward.x)
      expect(Math.cos(plane?.rotationY ?? NaN)).toBeCloseTo(inward.y)
    }
  })

  it('cuts the window out of the wall planes', () => {
    const window = { kind: 'window' as const, id: 'win', wall: 'back' as const, offset: 100, width: 100, sill: 90, height: 120 }
    const planes = wallPlanes(resolveScene(room({ openings: [window] }))).filter((p) => p.id.startsWith('back'))
    expect(planes).toHaveLength(4)
    const inside = planes.filter(({ position: [x, y] }) => x > 100 * M && x < 200 * M && y > 90 * M && y < 210 * M)
    expect(inside).toEqual([])
  })
})

describe('floorPlane', () => {
  it('covers the room at floor level', () => {
    expect(floorPlane(resolveScene(room()))).toEqual({ position: [1.5, 0, 1.5], size: [3, 3] })
  })
})
