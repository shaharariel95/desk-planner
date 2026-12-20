import { describe, expect, it } from 'vitest'
import { demoAfterWs, lRoom, patioRoom, testItem, testWorkstation } from './checks/testLayouts'
import { elevationOf, wallPanels, type ElevationRect } from './elevation'
import { blankLayout, type Layout, type Wall } from './model'
import { resolveScene } from './scene/resolveScene'

const WALLS: Wall[] = ['back', 'right', 'front', 'left']

function emptyRoom(patch: Partial<Layout> = {}): Layout {
  return { ...blankLayout(), openings: [], ...patch }
}

function sortRects(rects: ElevationRect[]): ElevationRect[] {
  return [...rects].sort((a, b) => a.u - b.u || a.z - b.z)
}

describe('elevationOf', () => {
  it('shows only what stands in front of the inner wall of an L', () => {
    const layout = emptyRoom({
      room: lRoom(),
      items: [
        testItem({ id: 'front', x: 100, y: 200, w: 40, d: 40 }),
        testItem({ id: 'past-end', x: 100, y: 20, w: 40, d: 40 }),
        testItem({ id: 'behind', x: 160, y: 20, w: 40, d: 40 }),
      ],
    })
    const e = elevationOf(resolveScene(layout), 'c3')
    expect(e.length).toBe(150)
    expect(e.faces.map((f) => f.sourceId)).toEqual(['front'])
    expect(e.faces[0]).toMatchObject({ distance: 10, front: 50, u: 50, w: 40 })
  })

  it("describes the demo after's back wall", () => {
    const e = elevationOf(resolveScene(demoAfterWs()), 'back')
    expect(e).toMatchObject({ wall: 'back', length: 274, height: 250 })
    expect(e.faces.find((f) => f.role === 'desk-top')).toMatchObject({ u: 119, w: 155 })
    expect(e.faces.filter((f) => f.role === 'monitor-panel')).toHaveLength(2)
  })

  it("puts the demo after's door on the left wall, hinged on the right seen from inside", () => {
    const e = elevationOf(resolveScene(demoAfterWs()), 'left')
    expect(e.openings).toEqual([expect.objectContaining({ kind: 'door', u: 202, w: 98, z: 0, h: 200, hinge: 'right' })])
  })

  it('shows a workstation rotated 90° on the right wall, and at 270° on the left', () => {
    const right = testWorkstation({ placement: { x: 300 - 70, y: 50, rotation: 90 } })
    const onRight = elevationOf(resolveScene(emptyRoom({ workstations: [right] })), 'right')
    expect(onRight.faces.find((f) => f.role === 'desk-top')).toMatchObject({ u: 50, w: 140 })
    const left = testWorkstation({ placement: { x: 0, y: 50, rotation: 270 } })
    const onLeft = elevationOf(resolveScene(emptyRoom({ workstations: [left] })), 'left')
    expect(onLeft.faces.find((f) => f.role === 'desk-top')).toMatchObject({ u: 300 - 190, w: 140 })
  })

  it('shows a turned item as wide as its turned silhouette', () => {
    const scene = resolveScene(emptyRoom({ items: [testItem({ id: 'desk', x: 50, y: 0, w: 120, d: 60, rotation: 30 })] }))
    const box = scene.boxes[0]!.box
    const face = elevationOf(scene, 'back').faces.find((f) => f.sourceId === 'desk')
    expect(face?.u).toBeCloseTo(box.x, 9)
    expect(face?.w).toBeCloseTo(120 * Math.cos(Math.PI / 6) + 60 * Math.sin(Math.PI / 6), 9)
  })

  it('includes a box 60 cm from the wall and leaves out one at 61', () => {
    const layout = emptyRoom({ items: [testItem({ id: 'near', y: 60 }), testItem({ id: 'far', x: 50, y: 61 })] })
    const ids = elevationOf(resolveScene(layout), 'back').faces.map((f) => f.sourceId)
    expect(ids).toEqual(['near'])
  })

  it('draws a wardrobe 30 cm out after a picture on the wall', () => {
    const layout = emptyRoom({
      items: [
        testItem({ id: 'wardrobe', x: 40, y: 30, w: 100, d: 60, h: 200 }),
        testItem({ id: 'picture', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'back', offset: 50, z: 150 } }),
      ],
    })
    const ids = elevationOf(resolveScene(layout), 'back').faces.map((f) => f.sourceId)
    expect(ids.indexOf('picture')).toBeLessThan(ids.indexOf('wardrobe'))
  })

  it('shows a socket only on its own wall', () => {
    const layout = emptyRoom({
      wallFeatures: [{ id: 'socket', kind: 'socket', wall: 'left', offset: 290, width: 8, z: 30, height: 8, protrusion: 1 }],
    })
    const scene = resolveScene(layout)
    expect(elevationOf(scene, 'left').faces.map((f) => f.sourceId)).toEqual(['socket'])
    expect(elevationOf(scene, 'back').faces).toEqual([])
  })

  it('shows a patio door from the floor on its wall', () => {
    const e = elevationOf(resolveScene(patioRoom('start')), 'back')
    expect(e.openings).toEqual([{ id: 'patio', kind: 'patio', hinge: null, u: 60, w: 180, z: 0, h: 210 }])
  })

  it('has no faces or openings in an empty room', () => {
    const scene = resolveScene(emptyRoom())
    for (const wall of WALLS) {
      expect(elevationOf(scene, wall)).toMatchObject({ faces: [], openings: [] })
    }
  })
})

describe('wallPanels', () => {
  it('cuts a window out of the wall', () => {
    const panels = wallPanels({ length: 300, height: 250, openings: [{ id: 'w', kind: 'window', hinge: null, u: 100, w: 100, z: 90, h: 120 }] })
    expect(sortRects(panels)).toEqual(
      sortRects([
        { u: 0, z: 0, w: 100, h: 250 },
        { u: 200, z: 0, w: 100, h: 250 },
        { u: 100, z: 0, w: 100, h: 90 },
        { u: 100, z: 210, w: 100, h: 40 },
      ]),
    )
  })

  it('leaves no panel above a full-height door', () => {
    const panels = wallPanels({ length: 300, height: 250, openings: [{ id: 'd', kind: 'door', hinge: 'left', u: 0, w: 80, z: 0, h: 250 }] })
    expect(panels).toEqual([{ u: 80, z: 0, w: 220, h: 250 }])
  })

  it('makes no negative or overlapping panels from overlapping openings', () => {
    const openings = [
      { id: 'a', kind: 'window' as const, hinge: null, u: 50, w: 100, z: 90, h: 100 },
      { id: 'b', kind: 'passage' as const, hinge: null, u: 120, w: 80, z: 0, h: 200 },
    ]
    const panels = wallPanels({ length: 300, height: 250, openings })
    for (const p of panels) {
      expect(p.w).toBeGreaterThan(0)
      expect(p.h).toBeGreaterThan(0)
    }
    for (const [i, a] of panels.entries()) {
      for (const b of panels.slice(i + 1)) {
        const overlap = a.u < b.u + b.w && b.u < a.u + a.w && a.z < b.z + b.h && b.z < a.z + a.h
        expect(overlap).toBe(false)
      }
    }
  })
})
