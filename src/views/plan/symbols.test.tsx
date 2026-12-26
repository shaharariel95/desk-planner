// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { quadCentre, turnedBounds, turnedRect, type Quad } from '../../domain/geometry/shape'
import { drawnPoints, pathPoints } from '../drawnPoints'
import { INSET, ItemDetail } from './ItemDetail'
import { symbolFor, type SymbolName } from './symbolFor'

afterEach(cleanup)

const ALL_SYMBOLS: SymbolName[] = [
  'desk-top',
  'leg',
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
  'keyboard',
  'mouse',
  'sofa',
  'table',
  'round-table',
  'dining-chair',
  'floor-lamp',
  'plant',
  'nightstand',
  'floor-fan',
  'rug',
  'tv',
  'wall-shelf',
  'coat-rack',
  'radiator',
  'pipe',
]

function countOf(name: SymbolName, w: number, d: number, selector: string): number {
  const n = renderIn(<ItemDetail name={name} shape={quadAt(0, 0, w, d, 0)} angle={0} />).querySelectorAll(selector).length
  cleanup()
  return n
}

function renderIn(el: ReactElement): SVGSVGElement {
  const { container } = render(<svg>{el}</svg>)
  return container.querySelector('svg')!
}

function quadAt(x: number, y: number, w: number, d: number, angle: number): Quad {
  return turnedRect({ x, y, ...turnedBounds(w, d, angle) }, w, d, angle)
}

function num(el: Element, name: string): number {
  return Number(el.getAttribute(name) ?? 0)
}

describe('symbolFor', () => {
  it('picks workstation parts by role', () => {
    for (const role of ['desk-top', 'leg', 'tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk', 'keyboard', 'mouse'] as const) {
      expect(symbolFor({ role, kind: null })).toBe(role)
    }
  })

  it('picks furniture by kind, one symbol for every bed', () => {
    expect(symbolFor({ role: 'furniture', kind: 'bookshelf' })).toBe('bookshelf')
    expect(symbolFor({ role: 'furniture', kind: 'drawer-unit' })).toBe('drawer-unit')
    expect(symbolFor({ role: 'furniture', kind: 'wardrobe' })).toBe('wardrobe')
    expect(symbolFor({ role: 'furniture', kind: 'armchair' })).toBe('armchair')
    expect(symbolFor({ role: 'furniture', kind: 'sofa' })).toBe('sofa')
    expect(symbolFor({ role: 'furniture', kind: 'plant' })).toBe('plant')
    for (const kind of ['bed-single', 'bed-double', 'bed-queen', 'bed-king'] as const) {
      expect(symbolFor({ role: 'furniture', kind })).toBe('bed')
    }
  })

  it('picks tables, dining chairs and lamps, a coffee table as a table', () => {
    for (const kind of ['table', 'round-table', 'dining-chair', 'floor-lamp'] as const) {
      expect(symbolFor({ role: 'furniture', kind })).toBe(kind)
    }
    expect(symbolFor({ role: 'furniture', kind: 'coffee-table' })).toBe('table')
  })

  it('picks the nightstand, fan, rug and wall items by kind', () => {
    expect(symbolFor({ role: 'furniture', kind: 'nightstand' })).toBe('nightstand')
    expect(symbolFor({ role: 'furniture', kind: 'floor-fan' })).toBe('floor-fan')
    expect(symbolFor({ role: 'rug', kind: 'rug' })).toBe('rug')
    for (const kind of ['tv', 'wall-shelf', 'coat-rack'] as const) {
      expect(symbolFor({ role: 'wall-item', kind })).toBe(kind)
    }
  })

  it('picks a radiator and a pipe by their feature kind', () => {
    expect(symbolFor({ role: 'wall-feature', kind: null, feature: { kind: 'radiator', wall: 'back' } })).toBe('radiator')
    expect(symbolFor({ role: 'wall-feature', kind: null, feature: { kind: 'pipe', wall: 'back' } })).toBe('pipe')
  })

  it('leaves the flat things on a wall a plain bar', () => {
    expect(symbolFor({ role: 'wall-item', kind: 'picture' })).toBeNull()
    for (const kind of ['socket', 'switch', 'other'] as const) {
      expect(symbolFor({ role: 'wall-feature', kind: null, feature: { kind, wall: 'back' } })).toBeNull()
    }
  })
})

describe('ItemDetail', () => {
  it.each([0, 90, 15])('turns with the item about its centre at %i°', (angle) => {
    const shape = quadAt(50, 40, 120, 60, angle)
    const c = quadCentre(shape)
    const g = renderIn(<ItemDetail name="desk-top" shape={shape} angle={angle} />).querySelector('g.plan-detail')!
    expect(g.getAttribute('transform')).toBe(`rotate(${angle} ${c.x} ${c.y})`)
    const inner = g.querySelector('svg')!
    expect(num(inner, 'width')).toBeCloseTo(120, 9)
    expect(num(inner, 'height')).toBeCloseTo(60, 9)
    expect(num(inner, 'x')).toBeCloseTo(c.x - 60, 9)
    expect(num(inner, 'y')).toBeCloseTo(c.y - 30, 9)
  })

  it('is hidden from assistive tech, marked for export and named', () => {
    const g = renderIn(<ItemDetail name="chair" shape={quadAt(0, 0, 50, 50, 0)} angle={0} />).querySelector('g.plan-detail')!
    expect(g.getAttribute('aria-hidden')).toBe('true')
    expect(g.hasAttribute('data-export-show')).toBe(true)
    expect(g.querySelector('svg')!.getAttribute('data-symbol')).toBe('chair')
  })

  it.each(ALL_SYMBOLS.map((n) => [n]))('draws %s at least 1 cm inside its box', (name) => {
    for (const [w, d] of [
      [160, 80],
      [45, 50],
      [8, 30],
      [30, 8],
    ] as const) {
      const svg = renderIn(<ItemDetail name={name} shape={quadAt(0, 0, w, d, 0)} angle={0} />).querySelector('svg[data-symbol]')
      for (const p of svg ? drawnPoints(svg) : []) {
        expect(p.x).toBeGreaterThanOrEqual(INSET - 1e-9)
        expect(p.x).toBeLessThanOrEqual(w - INSET + 1e-9)
        expect(p.y).toBeGreaterThanOrEqual(INSET - 1e-9)
        expect(p.y).toBeLessThanOrEqual(d - INSET + 1e-9)
      }
      cleanup()
    }
  })

  it('draws something for every symbol on a typical box', () => {
    for (const name of ALL_SYMBOLS) {
      const svg = renderIn(<ItemDetail name={name} shape={quadAt(0, 0, 60, 50, 0)} angle={0} />).querySelector('svg[data-symbol]')
      expect(svg?.children.length ?? 0, name).toBeGreaterThan(0)
      cleanup()
    }
  })

  it('draws nothing on a box under 4 cm on a side', () => {
    expect(renderIn(<ItemDetail name="monitor-panel" shape={quadAt(0, 0, 60, 3, 0)} angle={0} />).querySelector('g.plan-detail')).toBeNull()
  })

  it('draws no keyboard on a laptop stood on its edge', () => {
    expect(renderIn(<ItemDetail name="laptop" shape={quadAt(0, 0, 4, 33, 0)} angle={0} />).querySelector('.sym-keys')).toBeNull()
    cleanup()
    expect(renderIn(<ItemDetail name="laptop" shape={quadAt(0, 0, 34, 24, 0)} angle={0} />).querySelector('.sym-keys')).not.toBeNull()
  })

  it('draws one pillow under 120 cm wide and two from 120 cm', () => {
    expect(renderIn(<ItemDetail name="bed" shape={quadAt(0, 0, 90, 200, 0)} angle={0} />).querySelectorAll('.sym-pillow')).toHaveLength(1)
    cleanup()
    expect(renderIn(<ItemDetail name="bed" shape={quadAt(0, 0, 120, 200, 0)} angle={0} />).querySelectorAll('.sym-pillow')).toHaveLength(2)
  })

  it('draws books of mixed widths on a bookshelf, not even ticks', () => {
    const books = [...renderIn(<ItemDetail name="bookshelf" shape={quadAt(0, 0, 80, 30, 0)} angle={0} />).querySelectorAll('.sym-book')]
    expect(books.length).toBeGreaterThan(5)
    expect(new Set(books.map((b) => b.getAttribute('width'))).size).toBeGreaterThan(1)
  })

  it('draws the drawer handle as a bar', () => {
    expect(renderIn(<ItemDetail name="drawer-unit" shape={quadAt(0, 0, 40, 50, 0)} angle={0} />).querySelector('rect.sym-handle')).not.toBeNull()
  })

  it('gives a keyboard rows of keys and a mouse a rounded body', () => {
    expect(renderIn(<ItemDetail name="keyboard" shape={quadAt(0, 0, 44, 14, 0)} angle={0} />).querySelectorAll('.sym-keys line').length).toBeGreaterThanOrEqual(3)
    cleanup()
    const body = renderIn(<ItemDetail name="mouse" shape={quadAt(0, 0, 6, 11, 0)} angle={0} />).querySelector('rect.sym-mouse')!
    expect(num(body, 'rx')).toBeGreaterThan(1)
  })

  it('gives a sofa the same seat count as its 3D model', () => {
    expect(renderIn(<ItemDetail name="sofa" shape={quadAt(0, 0, 200, 90, 0)} angle={0} />).querySelectorAll('.sym-cushion')).toHaveLength(3)
    cleanup()
    expect(renderIn(<ItemDetail name="sofa" shape={quadAt(0, 0, 150, 90, 0)} angle={0} />).querySelectorAll('.sym-cushion')).toHaveLength(2)
  })

  it('draws a plant as a pot with leaves', () => {
    const svg = renderIn(<ItemDetail name="plant" shape={quadAt(0, 0, 40, 40, 0)} angle={0} />)
    expect(svg.querySelector('circle.sym-pot')).not.toBeNull()
    expect(svg.querySelectorAll('.sym-leaf').length).toBeGreaterThanOrEqual(5)
  })

  it('draws a nightstand top with a drawer pull at its front', () => {
    const pull = renderIn(<ItemDetail name="nightstand" shape={quadAt(0, 0, 45, 40, 0)} angle={0} />).querySelector('.sym-handle')!
    expect(num(pull, 'cy')).toBeGreaterThan(30)
  })

  it('draws a fan as a round base with its head tilted to the front', () => {
    expect(countOf('floor-fan', 40, 40, 'circle.sym-base')).toBe(1)
    expect(countOf('floor-fan', 40, 40, '.sym-head')).toBe(1)
  })

  it('draws a rug border with fringe on both short ends', () => {
    expect(countOf('rug', 160, 230, '.sym-border')).toBe(1)
    expect(countOf('rug', 160, 230, 'line.sym-fringe')).toBeGreaterThan(20)
  })

  it('draws a radiator column every 6 cm, the same as its 3D model', () => {
    expect(countOf('radiator', 100, 10, 'line.sym-column')).toBe(16)
  })

  it('draws a coat rack with its five hooks and three coats, as the 3D model does', () => {
    expect(countOf('coat-rack', 90, 30, '.sym-hook')).toBe(5)
    expect(countOf('coat-rack', 90, 30, '.sym-coat')).toBe(3)
  })

  it('draws wall shelf brackets at the wall side', () => {
    const brackets = renderIn(<ItemDetail name="wall-shelf" shape={quadAt(0, 0, 85, 25, 0)} angle={0} />).querySelectorAll('.sym-bracket')
    expect(brackets).toHaveLength(2)
    expect(num(brackets[0]!, 'y')).toBeLessThan(5)
  })

  it('puts the chair back on the +y side, away from the desk', () => {
    const back = renderIn(<ItemDetail name="chair" shape={quadAt(0, 0, 50, 50, 0)} angle={0} />).querySelector('.sym-back')!
    expect(Math.min(...pathPoints(back).map((p) => p.y))).toBeGreaterThan(25)
  })
})
