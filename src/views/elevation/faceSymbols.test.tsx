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

const ALL: ElevationSymbol[] = ['tower', 'mini', 'laptop', 'monitor-panel', 'chair', 'under-desk', 'bookshelf', 'drawer-unit', 'wardrobe', 'armchair', 'bed']

function boxOf(role: SceneRole, kind: FurnitureKind | null, angle = 0, w = 80, d = 30) {
  return { role, kind, angle, shape: turnedRect({ x: 0, y: 0, ...turnedBounds(w, d, angle) }, w, d, angle) }
}

function renderIn(el: ReactElement): SVGSVGElement {
  const { container } = render(<svg>{el}</svg>)
  return container.querySelector('svg')!
}

describe('elevationSymbolFor', () => {
  it('gives each workstation part and furniture kind its symbol when its front is in view', () => {
    for (const role of ['tower', 'mini', 'laptop', 'monitor-panel', 'chair', 'under-desk'] as const) {
      expect(elevationSymbolFor(boxOf(role, null), BACK, 80)).toBe(role)
    }
    for (const kind of ['bookshelf', 'drawer-unit', 'wardrobe', 'armchair'] as const) {
      expect(elevationSymbolFor(boxOf('furniture', kind), BACK, 80)).toBe(kind)
    }
    for (const kind of ['bed-single', 'bed-double', 'bed-queen', 'bed-king'] as const) {
      expect(elevationSymbolFor(boxOf('furniture', kind), BACK, 80)).toBe('bed')
    }
  })

  it('leaves edge-on and other parts plain', () => {
    for (const role of ['desk-top', 'leg', 'monitor-stand'] as const) {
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

  it('draws nothing on a face under 4 cm, or on a laptop stood on its edge', () => {
    expect(renderIn(<FaceDetail name="tower" x={0} y={0} w={20} h={3} />).querySelector('g.el-detail')).toBeNull()
    cleanup()
    expect(renderIn(<FaceDetail name="laptop" x={0} y={0} w={4} h={33} />).querySelector('g.el-detail')).toBeNull()
  })
})
