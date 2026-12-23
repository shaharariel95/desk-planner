// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Vec2 } from '../../domain/model'
import { quadCentre, turnedBounds, turnedRect, type Quad } from '../../domain/geometry/shape'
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
]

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

function pathPoints(el: Element): Vec2[] {
  const d = el.getAttribute('d') ?? ''
  expect(d).toMatch(/^[MLQCZ\d\s.,-]*$/)
  const ns = (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number)
  const points: Vec2[] = []
  for (let i = 0; i + 1 < ns.length; i += 2) {
    points.push({ x: ns[i]!, y: ns[i + 1]! })
  }
  return points
}

function drawnPoints(svg: Element): Vec2[] {
  const points: Vec2[] = []
  for (const el of svg.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase()
    if (tag === 'rect') {
      points.push({ x: num(el, 'x'), y: num(el, 'y') }, { x: num(el, 'x') + num(el, 'width'), y: num(el, 'y') + num(el, 'height') })
    } else if (tag === 'line') {
      points.push({ x: num(el, 'x1'), y: num(el, 'y1') }, { x: num(el, 'x2'), y: num(el, 'y2') })
    } else if (tag === 'circle') {
      const r = num(el, 'r')
      points.push({ x: num(el, 'cx') - r, y: num(el, 'cy') - r }, { x: num(el, 'cx') + r, y: num(el, 'cy') + r })
    } else if (tag === 'path') {
      points.push(...pathPoints(el))
    } else if (tag !== 'g') {
      throw new Error(`unexpected element ${tag}`)
    }
  }
  return points
}

describe('symbolFor', () => {
  it('picks workstation parts by role', () => {
    for (const role of ['desk-top', 'leg', 'tower', 'mini', 'laptop', 'monitor-panel', 'monitor-stand', 'chair', 'under-desk'] as const) {
      expect(symbolFor({ role, kind: null })).toBe(role)
    }
  })

  it('picks furniture by kind, one symbol for every bed', () => {
    expect(symbolFor({ role: 'furniture', kind: 'bookshelf' })).toBe('bookshelf')
    expect(symbolFor({ role: 'furniture', kind: 'drawer-unit' })).toBe('drawer-unit')
    expect(symbolFor({ role: 'furniture', kind: 'wardrobe' })).toBe('wardrobe')
    expect(symbolFor({ role: 'furniture', kind: 'armchair' })).toBe('armchair')
    for (const kind of ['bed-single', 'bed-double', 'bed-queen', 'bed-king'] as const) {
      expect(symbolFor({ role: 'furniture', kind })).toBe('bed')
    }
  })

  it('leaves everything else a plain box', () => {
    for (const kind of ['nightstand', 'floor-fan', 'plant'] as const) {
      expect(symbolFor({ role: 'furniture', kind })).toBeNull()
    }
    expect(symbolFor({ role: 'rug', kind: 'rug' })).toBeNull()
    expect(symbolFor({ role: 'wall-item', kind: 'tv' })).toBeNull()
    expect(symbolFor({ role: 'wall-item', kind: 'wall-shelf' })).toBeNull()
    expect(symbolFor({ role: 'wall-feature', kind: null })).toBeNull()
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

  it('puts the chair back on the +y side, away from the desk', () => {
    const back = renderIn(<ItemDetail name="chair" shape={quadAt(0, 0, 50, 50, 0)} angle={0} />).querySelector('.sym-back')!
    expect(Math.min(...pathPoints(back).map((p) => p.y))).toBeGreaterThan(25)
  })
})
