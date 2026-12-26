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

const BACK_WALL: { inward: Vec2; dir: Vec2 } = { inward: { x: 0, y: 1 }, dir: { x: 1, y: 0 } }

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
  'nightstand',
  'floor-fan',
  'plant',
  'table',
  'round-table',
  'dining-chair',
  'dining-chair-side',
  'floor-lamp',
  'picture',
  'tv',
  'socket',
  'switch',
  'radiator',
  'pipe',
  'bed-side',
  'sofa-side',
  'armchair-side',
  'cabinet-side',
  'nightstand-side',
  'floor-fan-side',
  'chair-side',
  'monitor-side',
  'tower-side',
  'laptop-side',
  'leg-holes',
  'sofa-back',
  'chair-back',
  'monitor-back',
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

const nameOf = (b: Parameters<typeof elevationSymbolFor>[0], faceW = 80, frame = BACK_WALL, legs?: 'solid' | 'holes') => elevationSymbolFor(b, frame, faceW, legs)?.name ?? null

describe('elevationSymbolFor', () => {
  it('gives each workstation part and furniture kind its symbol when its front is in view', () => {
    for (const role of ['tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk'] as const) {
      expect(nameOf(boxOf(role, null))).toBe(role)
    }
    for (const kind of ['bookshelf', 'drawer-unit', 'wardrobe', 'armchair', 'sofa', 'nightstand', 'floor-fan', 'plant'] as const) {
      expect(nameOf(boxOf('furniture', kind))).toBe(kind)
    }
    for (const kind of ['coat-rack', 'picture', 'tv'] as const) {
      expect(nameOf(boxOf('wall-item', kind))).toBe(kind)
    }
    for (const kind of ['bed-single', 'bed-double', 'bed-queen', 'bed-king'] as const) {
      expect(nameOf(boxOf('furniture', kind))).toBe('bed')
    }
    expect(elevationSymbolFor(boxOf('furniture', 'bed-double'), BACK_WALL, 80)?.flip).toBe(false)
  })

  it('draws tables and lamps the same from every side, and a dining chair in profile from the side', () => {
    for (const [kind, name] of [
      ['table', 'table'],
      ['coffee-table', 'table'],
      ['round-table', 'round-table'],
      ['floor-lamp', 'floor-lamp'],
    ] as const) {
      expect([0, 90, 180].map((angle) => nameOf(boxOf('furniture', kind, angle), angle === 90 ? 30 : 80))).toEqual([name, name, name])
    }
    expect([0, 90, 180].map((angle) => nameOf(boxOf('furniture', 'dining-chair', angle), angle === 90 ? 30 : 80))).toEqual(['dining-chair', 'dining-chair-side', 'dining-chair'])
  })

  it('draws wall features by their kind', () => {
    for (const kind of ['socket', 'switch', 'radiator', 'pipe'] as const) {
      expect(nameOf({ ...boxOf('wall-feature', null), feature: { kind, wall: 'back' } })).toBe(kind)
    }
    expect(nameOf({ ...boxOf('wall-feature', null), feature: { kind: 'other', wall: 'back' } })).toBeNull()
  })

  it('leaves edge-on and other parts plain', () => {
    for (const role of ['desk-top', 'leg', 'keyboard', 'mouse'] as const) {
      expect(nameOf(boxOf(role, null))).toBeNull()
    }
    expect(nameOf(boxOf('wall-item', 'wall-shelf'))).toBeNull()
  })

  it('draws a side profile when the item is seen side-on, its front toward where it points', () => {
    for (const [kind, name] of [
      ['bed-double', 'bed-side'],
      ['sofa', 'sofa-side'],
      ['armchair', 'armchair-side'],
      ['wardrobe', 'cabinet-side'],
      ['bookshelf', 'cabinet-side'],
      ['drawer-unit', 'cabinet-side'],
      ['nightstand', 'nightstand-side'],
      ['floor-fan', 'floor-fan-side'],
      ['plant', 'plant'],
    ] as const) {
      expect(nameOf(boxOf('furniture', kind, 90), 30), kind).toBe(name)
    }
    for (const [role, name] of [
      ['chair', 'chair-side'],
      ['monitor-panel', 'monitor-side'],
      ['tower', 'tower-side'],
      ['laptop', 'laptop-side'],
    ] as const) {
      expect(nameOf(boxOf(role, null, 90), 30), role).toBe(name)
    }
    expect(elevationSymbolFor(boxOf('furniture', 'bed-double', 90), BACK_WALL, 30)?.flip).toBe(true)
    expect(elevationSymbolFor(boxOf('furniture', 'bed-double', 270), BACK_WALL, 30)?.flip).toBe(false)
  })

  it('draws the holes through a panel leg seen side-on, and nothing on a solid one', () => {
    expect(nameOf(boxOf('leg', null, 90), 30, BACK_WALL, 'holes')).toBe('leg-holes')
    expect(nameOf(boxOf('leg', null, 90), 30, BACK_WALL, 'solid')).toBeNull()
    expect(nameOf(boxOf('leg', null, 0), 80, BACK_WALL, 'holes')).toBeNull()
  })

  it('draws the back of seats and screens seen from behind', () => {
    expect(nameOf(boxOf('furniture', 'sofa', 180))).toBe('sofa-back')
    expect(nameOf(boxOf('furniture', 'armchair', 180))).toBe('sofa-back')
    expect(nameOf(boxOf('chair', null, 180))).toBe('chair-back')
    expect(nameOf(boxOf('monitor-panel', null, 180))).toBe('monitor-back')
    expect(nameOf(boxOf('furniture', 'floor-fan', 180))).toBe('floor-fan')
    expect(nameOf(boxOf('furniture', 'bookshelf', 180))).toBeNull()
  })

  it('leaves a turned face plain', () => {
    expect(nameOf(boxOf('furniture', 'bookshelf', 15), 85)).toBeNull()
  })

  it('finds the front on the wall it faces', () => {
    const turned = boxOf('furniture', 'bookshelf', 90)
    expect(nameOf(turned, 80, { inward: { x: -1, y: 0 }, dir: { x: 0, y: 1 } })).toBe('bookshelf')
  })

  it('leaves a face cut at the wall end plain', () => {
    expect(nameOf(boxOf('furniture', 'bookshelf'), 70)).toBeNull()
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

  it('mirrors a profile whose front points left', () => {
    const g = renderIn(<FaceDetail name="bed-side" x={0} y={0} w={200} h={50} flip />).querySelector('svg[data-symbol] > g')!
    expect(g.getAttribute('transform')).toBe('translate(200 0) scale(-1 1)')
  })

  it('draws a monitor stand neck even when the screen sits only 2 cm above the desk', () => {
    expect(renderIn(<FaceDetail name="monitor-stand" x={0} y={0} w={25} h={2} />).querySelector('rect.sym-neck')).not.toBeNull()
  })

  it('gives a chair a base, a gas lift and a seat', () => {
    expect(countOf('chair', 60, 45, '.sym-base')).toBe(1)
    expect(countOf('chair', 60, 45, '.sym-lift')).toBe(1)
  })

  it('draws a socket with a pair of pin holes per outlet', () => {
    expect(countOf('socket', 16, 8, '.sym-pin')).toBe(4)
    expect(countOf('socket', 8, 8, '.sym-pin')).toBe(2)
  })

  it('draws the holes through a panel leg', () => {
    expect(countOf('leg-holes', 60, 70, 'circle.sym-hole')).toBeGreaterThan(4)
  })

  it('draws nothing on a face under 4 cm, or on a laptop stood on its edge', () => {
    expect(renderIn(<FaceDetail name="tower" x={0} y={0} w={20} h={3} />).querySelector('g.el-detail')).toBeNull()
    cleanup()
    expect(renderIn(<FaceDetail name="laptop" x={0} y={0} w={4} h={33} />).querySelector('g.el-detail')).toBeNull()
  })
})
