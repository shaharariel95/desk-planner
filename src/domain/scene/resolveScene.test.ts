import { describe, expect, it } from 'vitest'
import type { FurnitureItem, Layout, Room } from '../model'
import { demoAfterWs, patioRoom } from '../checks/testLayouts'
import { quadOfBox } from '../geometry/shape'
import { rectRoom } from '../walls'
import { resolveScene } from './resolveScene'
import type { Scene } from './types'

function layout(patch: Partial<Layout> = {}): Layout {
  return {
    id: 't',
    name: 'Test',
    room: rectRoom(274, 300, 250),
    openings: [
      { kind: 'door', id: 'door', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'in' },
    ],
    wallFeatures: [],
    items: [],
    workstations: [],
    ...patch,
  }
}

function item(patch: Partial<FurnitureItem> & { id: string }): FurnitureItem {
  return { kind: 'bed-double', label: 'Item', layer: 'floor', x: 0, y: 0, rotation: 0, w: 10, d: 10, h: 10, ...patch }
}

function boxOf(scene: Scene, id: string) {
  const found = scene.boxes.find((b) => b.sourceId === id)
  if (!found) {
    throw new Error(`no box for ${id}`)
  }
  return found
}

describe('resolveScene', () => {
  it('places the demo door hinged at the back-left corner, opening toward the back wall', () => {
    expect(resolveScene(layout()).doors[0]).toMatchObject({
      hinge: { x: 0, y: 0 },
      closedDir: { x: 0, y: 1 },
      openDir: { x: 1, y: 0 },
      width: 98,
      height: 200,
      swing: 'in',
    })
  })

  it('puts the hinge at the offset end for hinge "start"', () => {
    const l = layout({ openings: [{ kind: 'door', id: 'd', wall: 'front', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' }] })
    expect(resolveScene(l).doors[0]).toMatchObject({ hinge: { x: 254, y: 300 }, closedDir: { x: -1, y: 0 }, openDir: { x: 0, y: -1 } })
  })

  it('flips the open direction for out-swing doors', () => {
    const l = layout({ openings: [{ kind: 'door', id: 'd', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'out' }] })
    expect(resolveScene(l).doors[0]?.openDir).toEqual({ x: -1, y: 0 })
  })

  it('resolves a 30° item with a turned shape and its straight box', () => {
    const scene = resolveScene(layout({ items: [item({ id: 'desk', x: 100, y: 100, w: 120, d: 60, h: 75, rotation: 30 })] }))
    const b = boxOf(scene, 'desk')
    expect(b.angle).toBe(30)
    expect(b.box.w).toBeCloseTo(133.92, 2)
    expect(b.box.d).toBeCloseTo(111.96, 2)
    const cx = b.shape.reduce((s, p) => s + p.x, 0) / 4
    const cy = b.shape.reduce((s, p) => s + p.y, 0) / 4
    expect(cx).toBeCloseTo(166.96, 2)
    expect(cy).toBeCloseTo(155.98, 2)
    expect(Math.hypot(b.shape[1].x - b.shape[0].x, b.shape[1].y - b.shape[0].y)).toBeCloseTo(120, 9)
  })

  it('keeps every existing scene box at right angles', () => {
    const scene = resolveScene(demoAfterWs())
    const sorted = (ps: readonly { x: number; y: number }[]) => [...ps].sort((a, b) => a.x - b.x || a.y - b.y)
    for (const b of scene.boxes) {
      expect(sorted(b.shape)).toEqual(sorted(quadOfBox(b.box)))
    }
    for (const ws of scene.workstations) {
      expect(sorted(ws.shape)).toEqual(sorted(quadOfBox(ws.footprint)))
    }
  })

  it('lays a wall item along an angled wall', () => {
    const room: Room = {
      corners: [
        { id: 'k0', name: 'Wall 1', x: 0, y: 0 },
        { id: 'k1', name: 'Wall 2', x: 200, y: 200 },
        { id: 'k2', name: 'Wall 3', x: 0, y: 200 },
      ],
      height: 250,
    }
    const scene = resolveScene({ ...layout({ items: [item({ id: 'shelf', layer: 'wall', w: 80, d: 25, h: 20, wall: { wall: 'k0', offset: 20, z: 120 } })] }), openings: [], room })
    const b = boxOf(scene, 'shelf')
    expect(b.angle).toBe(45)
    expect(b.wall).toBe('k0')
    const [p, q, qIn, pIn] = b.shape
    expect(Math.abs(p.x - p.y)).toBeLessThan(1e-9)
    expect(Math.abs(q.x - q.y)).toBeLessThan(1e-9)
    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeCloseTo(80, 9)
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(20, 9)
    expect((pIn.y - pIn.x) / Math.SQRT2).toBeCloseTo(25, 9)
    expect((qIn.y - qIn.x) / Math.SQRT2).toBeCloseTo(25, 9)
  })

  it('rotates floor footprints', () => {
    const scene = resolveScene(layout({ items: [item({ id: 'bed', x: 10, y: 20, w: 140, d: 200, h: 50, rotation: 90 })] }))
    expect(boxOf(scene, 'bed').box).toMatchObject({ x: 10, y: 20, w: 200, d: 140, z: 0, h: 50 })
    expect(boxOf(scene, 'bed').role).toBe('furniture')
  })

  it('places wall items flush against their wall', () => {
    const scene = resolveScene(
      layout({
        items: [
          item({ id: 'pic', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'back', offset: 50, z: 150 } }),
          item({ id: 'pic2', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'right', offset: 50, z: 150 } }),
        ],
      }),
    )
    expect(boxOf(scene, 'pic').box).toMatchObject({ x: 50, y: 0, w: 60, d: 3, z: 150, h: 40 })
    expect(boxOf(scene, 'pic').role).toBe('wall-item')
    expect(boxOf(scene, 'pic2').box).toMatchObject({ x: 271, y: 50, w: 3, d: 60 })
  })

  it('gives rugs the rug role', () => {
    const scene = resolveScene(layout({ items: [item({ id: 'rug', layer: 'rug', w: 160, d: 230, h: 1 })] }))
    expect(boxOf(scene, 'rug').role).toBe('rug')
  })

  it('resolves wall features and windows', () => {
    const scene = resolveScene(
      layout({
        openings: [{ kind: 'window', id: 'win', wall: 'back', offset: 100, width: 120, sill: 90, height: 120 }],
        wallFeatures: [{ id: 'rad', kind: 'radiator', wall: 'back', offset: 100, width: 100, z: 15, height: 60, protrusion: 10 }],
      }),
    )
    expect(scene.windows[0]).toMatchObject({ from: { x: 100, y: 0 }, to: { x: 220, y: 0 }, sill: 90, height: 120 })
    expect(boxOf(scene, 'rad').box).toMatchObject({ x: 100, y: 0, w: 100, d: 10, z: 15, h: 60 })
    expect(boxOf(scene, 'rad').role).toBe('wall-feature')
  })

  it('names an unlabelled wall feature by its kind, capitalised, and keeps a label it has', () => {
    const scene = resolveScene(
      layout({
        wallFeatures: [
          { id: 's', kind: 'socket', wall: 'back', offset: 20, width: 8, z: 30, height: 8, protrusion: 1 },
          { id: 'x', kind: 'other', wall: 'back', offset: 60, width: 8, z: 30, height: 8, protrusion: 1 },
          { id: 'l', kind: 'socket', wall: 'back', offset: 100, width: 8, z: 30, height: 8, protrusion: 1, label: 'USB socket' },
        ],
      }),
    )
    expect(['s', 'x', 'l'].map((id) => boxOf(scene, id).label)).toEqual(['Socket', 'Wall feature', 'USB socket'])
  })
})

describe('patio doors', () => {
  it('opens the half by the start corner', () => {
    const scene = resolveScene(patioRoom('start'))
    expect(scene.patios[0]).toMatchObject({ from: { x: 60, y: 0 }, to: { x: 240, y: 0 }, clearFrom: { x: 60, y: 0 }, clearTo: { x: 150, y: 0 }, height: 210 })
  })

  it('opens the half by the end corner', () => {
    expect(resolveScene(patioRoom('end')).patios[0]).toMatchObject({ clearFrom: { x: 150, y: 0 }, clearTo: { x: 240, y: 0 } })
  })
})
