import { describe, expect, it } from 'vitest'
import { runChecks } from '../../domain/checks/runChecks'
import { lRoom, testItem } from '../../domain/checks/testLayouts'
import { blankLayout, type Layout } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { roomWalls, wallFrame } from '../../domain/walls'
import { floorShape, openingFrames, sceneMeshes, wallPlanes } from './meshes'
import { M, toThree } from './space'

function cross(a: number[], b: number[]): number[] {
  const [a0 = 0, a1 = 0, a2 = 0] = a
  const [b0 = 0, b1 = 0, b2 = 0] = b
  return [a1 * b2 - a2 * b1, a2 * b0 - a0 * b2, a0 * b1 - a1 * b0]
}

const room = (patch: Partial<Layout> = {}): Layout => ({ ...blankLayout(), openings: [], ...patch })

describe('turned meshes', () => {
  it('turns the 3D mesh to match the plan', () => {
    const scene = resolveScene(room({ items: [testItem({ id: 'desk', x: 50, y: 50, w: 120, d: 60, h: 74, rotation: 30 })] }))
    const mesh = sceneMeshes(scene, [])[0]!
    expect(mesh.size[0]).toBeCloseTo(1.2, 9)
    expect(mesh.size[2]).toBeCloseTo(0.6, 9)
    const a = mesh.rotationY
    const localX = [Math.cos(a), 0, -Math.sin(a)]
    const [bl, br] = scene.boxes[0]!.shape
    const from = toThree({ ...bl, z: 0 })
    const to = toThree({ ...br, z: 0 })
    const len = Math.hypot(to[0] - from[0], to[2] - from[2])
    expect(localX[0]).toBeCloseTo((to[0] - from[0]) / len, 9)
    expect(localX[2]).toBeCloseTo((to[2] - from[2]) / len, 9)
  })

  it('leaves a straight item unturned', () => {
    const scene = resolveScene(room({ items: [testItem({ id: 'desk', w: 120, d: 60 })] }))
    expect(sceneMeshes(scene, [])[0]!.rotationY).toBe(0)
  })
})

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
      {
        id: 'w',
        sourceId: 'w',
        tone: 'furniture',
        position: [0.6, 1, 0.5],
        size: [1, 2, 0.6],
        rotationY: 0,
        status: null,
        model: 'wardrobe',
        sizeCm: { w: 100, d: 60, h: 200 },
        modelRotationY: 0,
        arm: null,
      },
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

describe('openingFrames', () => {
  it('puts a frame in each window and patio door, centred in the hole and facing into the room', () => {
    const window = { kind: 'window' as const, id: 'win', wall: 'back' as const, offset: 100, width: 100, sill: 90, height: 120 }
    const patio = { kind: 'patio' as const, id: 'pat', wall: 'right' as const, offset: 50, width: 160, height: 210, opens: 'end' as const }
    const scene = resolveScene(room({ openings: [window, patio] }))
    const frames = openingFrames(scene)
    const back = wallPlanes(scene).find((p) => p.id.startsWith('back'))!
    const right = wallPlanes(scene).find((p) => p.id.startsWith('right'))!
    expect(frames).toHaveLength(2)
    const win = frames.find((f) => f.id === 'win')!
    expect(win.kind).toBe('window')
    win.position.forEach((v, i) => expect(v).toBeCloseTo(toThree({ x: 150, y: 0, z: 150 })[i]!, 9))
    expect(win.sizeCm).toEqual({ w: 100, h: 120 })
    expect(win.rotationY).toBeCloseTo(back.rotationY, 9)
    const pat = frames.find((f) => f.id === 'pat')!
    expect(pat.kind).toBe('patio')
    expect(pat.position[1]).toBeCloseTo(M * 105, 9)
    expect(pat.rotationY).toBeCloseTo(right.rotationY, 9)
  })
})

describe('wallPlanes on any outline', () => {
  it('gives every wall of an L an inward-facing plane', () => {
    const scene = resolveScene(room({ room: lRoom() }))
    for (const { id, inward } of roomWalls(scene.room)) {
      const plane = wallPlanes(scene).find((p) => p.id.startsWith(`${id}-`))
      expect(Math.sin(plane?.rotationY ?? NaN), id).toBeCloseTo(inward.x)
      expect(Math.cos(plane?.rotationY ?? NaN), id).toBeCloseTo(inward.y)
    }
  })

  it('keeps each turn in (−π, π]', () => {
    const planes = wallPlanes(resolveScene(room()))
    expect(planes.find((p) => p.id.startsWith('front-'))?.rotationY).toBeCloseTo(Math.PI)
    expect(planes.find((p) => p.id.startsWith('right-'))?.rotationY).toBeCloseTo(-Math.PI / 2)
    expect(planes.find((p) => p.id.startsWith('left-'))?.rotationY).toBeCloseTo(Math.PI / 2)
  })
})

describe('floorShape', () => {
  it('follows the outline, in metres, on the plane that lies flat under a −90° turn about X', () => {
    expect(floorShape(resolveScene(room({ room: lRoom() })))).toEqual([
      { x: 0, y: -0 },
      { x: 3, y: -0 },
      { x: 3, y: -1.5 },
      { x: 1.5, y: -1.5 },
      { x: 1.5, y: -3 },
      { x: 0, y: -3 },
    ])
  })
})
