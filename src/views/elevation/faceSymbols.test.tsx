// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { turnedBounds, turnedRect } from '../../domain/geometry/shape'
import type { FurnitureKind, Vec2 } from '../../domain/model'
import type { SceneRole } from '../../domain/scene/types'
import { drawnPoints } from '../drawnPoints'
import { INSET } from '../plan/ItemDetail'
import { elevationSymbolFor, type ElevationSymbol } from './elevationSymbolFor'
import { FaceDetail } from './FaceDetail'

afterEach(cleanup)

const BACK: Vec2 = { x: 0, y: 1 }

const ALL: ElevationSymbol[] = [
  'tower',
  'mini',
  'laptop',
  'monitor-panel',
  'monitor-stand',
  'chair',
  'under-desk',
  'bookshelf',
  'drawer-unit',
  'wardrobe',
  'armchair',
  'bed',
  'sofa',
  'coat-rack',
]

function countOf(name: ElevationSymbol, w: number, h: number, selector: string): number {
  const n = renderIn(<FaceDetail name={name} x={0} y={0} w={w} h={h} />).querySelectorAll(selector).length
  cleanup()
  return n
}

function boxOf(role: SceneRole, kind: FurnitureKind | null, angle = 0, w = 80, d = 30) {
  return { role, kind, angle, shape: turnedRect({ x: 0, y: 0, ...turnedBounds(w, d, angle) }, w, d, angle) }
}

function renderIn(el: ReactElement): SVGSVGElement {
  const { container } = render(<svg>{el}</svg>)
  return container.querySelector('svg')!
}

describe('elevationSymbolFor', () => {
  it('gives each workstation part and furniture kind its symbol when its front is in view', () => {
    for (const role of ['tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk'] as const) {
      expect(elevationSymbolFor(boxOf(role, null), BACK, 80)).toBe(role)
    }
    for (const kind of ['bookshelf', 'drawer-unit', 'wardrobe', 'armchair', 'sofa'] as const) {
      expect(elevationSymbolFor(boxOf('furniture', kind), BACK, 80)).toBe(kind)
    }
    expect(elevationSymbolFor(boxOf('wall-item', 'coat-rack'), BACK, 80)).toBe('coat-rack')
    for (const kind of ['bed-single', 'bed-double', 'bed-queen', 'bed-king'] as const) {
      expect(elevationSymbolFor(boxOf('furniture', kind), BACK, 80)).toBe('bed')
    }
  })

  it('leaves edge-on and other parts plain', () => {
    for (const role of ['desk-top', 'leg', 'keyboard', 'mouse'] as const) {
      expect(elevationSymbolFor(boxOf(role, null), BACK, 80)).toBeNull()
    }
    expect(elevationSymbolFor(boxOf('furniture', 'nightstand'), BACK, 80)).toBeNull()
    expect(elevationSymbolFor(boxOf('furniture', 'plant'), BACK, 80)).toBeNull()
    expect(elevationSymbolFor(boxOf('wall-item', 'tv'), BACK, 80)).toBeNull()
    expect(elevationSymbolFor(boxOf('wall-feature', null), BACK, 80)).toBeNull()
  })

  it('draws only the front: not the back, a side, or a turned face', () => {
    expect(elevationSymbolFor(boxOf('furniture', 'bookshelf', 180), BACK, 80)).toBeNull()
    expect(elevationSymbolFor(boxOf('furniture', 'bookshelf', 90), BACK, 30)).toBeNull()
    expect(elevationSymbolFor(boxOf('furniture', 'bookshelf', 15), BACK, 85)).toBeNull()
  })

  it('finds the front on the wall it faces', () => {
    const turned = boxOf('furniture', 'bookshelf', 90)
    expect(elevationSymbolFor(turned, { x: -1, y: 0 }, 80)).toBe('bookshelf')
    expect(elevationSymbolFor(turned, { x: 1, y: 0 }, 80)).toBeNull()
  })

  it('leaves a face cut at the wall end plain', () => {
    expect(elevationSymbolFor(boxOf('furniture', 'bookshelf'), BACK, 70)).toBeNull()
  })
})

describe('FaceDetail', () => {
  it('sits on the face, hidden from assistive tech and marked for export', () => {
    const g = renderIn(<FaceDetail name="bookshelf" x={50} y={70} w={80} h={180} />).querySelector('g.el-detail')!
    expect(g.getAttribute('aria-hidden')).toBe('true')
    expect(g.hasAttribute('data-export-show')).toBe(true)
    const inner = g.querySelector('svg')!
    expect([inner.getAttribute('x'), inner.getAttribute('y'), inner.getAttribute('width'), inner.getAttribute('height')]).toEqual(['50', '70', '80', '180'])
    expect(inner.getAttribute('data-symbol')).toBe('bookshelf')
  })

  it.each(ALL.map((n) => [n]))('draws %s at least 1 cm inside its face', (name) => {
    for (const [w, h] of [
      [160, 80],
      [45, 50],
      [8, 30],
      [30, 8],
    ] as const) {
      const svg = renderIn(<FaceDetail name={name} x={0} y={0} w={w} h={h} />).querySelector('svg[data-symbol]')
      for (const p of svg ? drawnPoints(svg) : []) {
        expect(p.x).toBeGreaterThanOrEqual(INSET - 1e-9)
        expect(p.x).toBeLessThanOrEqual(w - INSET + 1e-9)
        expect(p.y).toBeGreaterThanOrEqual(INSET - 1e-9)
        expect(p.y).toBeLessThanOrEqual(h - INSET + 1e-9)
      }
      cleanup()
    }
  })

  it('draws something for every symbol on a typical face', () => {
    for (const name of ALL) {
      const svg = renderIn(<FaceDetail name={name} x={0} y={0} w={60} h={50} />).querySelector('svg[data-symbol]')
      expect(svg?.children.length ?? 0, name).toBeGreaterThan(0)
      cleanup()
    }
  })

  it('puts more shelves in a taller bookshelf', () => {
    expect(countOf('bookshelf', 80, 180, '.sym-shelf')).toBeGreaterThanOrEqual(4)
    expect(countOf('bookshelf', 80, 90, '.sym-shelf')).toBeLessThan(countOf('bookshelf', 80, 180, '.sym-shelf'))
  })

  it('gives a drawer unit a drawer front about every 18 cm of height, each with a handle', () => {
    expect(countOf('drawer-unit', 40, 60, '.sym-drawer')).toBe(3)
    expect(countOf('drawer-unit', 40, 30, '.sym-drawer')).toBe(2)
    expect(countOf('drawer-unit', 40, 60, '.sym-handle')).toBe(3)
  })

  it('gives a wardrobe two doors from 60 cm wide and one below, each with a handle', () => {
    expect(countOf('wardrobe', 100, 200, '.sym-door')).toBe(2)
    expect(countOf('wardrobe', 100, 200, '.sym-handle')).toBe(2)
    expect(countOf('wardrobe', 50, 200, '.sym-door')).toBe(1)
  })

  it('draws a monitor stand as a neck on a foot', () => {
    const svg = renderIn(<FaceDetail name="monitor-stand" x={0} y={0} w={25} h={8} />)
    const neck = svg.querySelector('rect.sym-neck')!
    expect(Number(neck.getAttribute('width'))).toBeLessThan(25 / 2)
    expect(svg.querySelector('rect.sym-foot')).not.toBeNull()
  })

  it('gives a sofa the same seat count as its 3D model', () => {
    expect(countOf('sofa', 200, 85, '.sym-cushion')).toBe(3)
    expect(countOf('sofa', 150, 85, '.sym-cushion')).toBe(2)
  })

  it('hangs three coats from the coat rack rail', () => {
    expect(countOf('coat-rack', 90, 100, '.sym-rail')).toBe(1)
    expect(countOf('coat-rack', 90, 100, '.sym-coat')).toBe(3)
  })

  it('draws nothing on a face under 4 cm, or on a laptop stood on its edge', () => {
    expect(renderIn(<FaceDetail name="tower" x={0} y={0} w={20} h={3} />).querySelector('g.el-detail')).toBeNull()
    cleanup()
    expect(renderIn(<FaceDetail name="laptop" x={0} y={0} w={4} h={33} />).querySelector('g.el-detail')).toBeNull()
  })
})
