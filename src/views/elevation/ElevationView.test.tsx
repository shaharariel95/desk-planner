// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runChecks } from '../../domain/checks/runChecks'
import { demoAfterWs, lRoom, patioRoom, testItem } from '../../domain/checks/testLayouts'
import { blankLayout, type Layout, type Wall } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { DETAIL_MIN_PX_PER_CM } from '../plan/ItemDetail'
import { ElevationDrawing, ElevationView } from './ElevationView'

afterEach(cleanup)

function renderWall(layout: Layout, wall: Wall, onWall: (w: Wall) => void = () => {}) {
  const scene = resolveScene(layout)
  return render(<ElevationView scene={scene} checks={runChecks(scene)} wall={wall} onWall={onWall} units="cm" />)
}

describe('ElevationView', () => {
  it('offers every wall of an L', () => {
    renderWall({ ...blankLayout(), room: lRoom(), openings: [] }, 'c3')
    expect(screen.getAllByRole('radio')).toHaveLength(6)
    expect(screen.getByRole('img', { name: 'Wall 4 elevation, 150 cm by 250 cm' })).toBeTruthy()
  })

  it('draws a patio door as glazing with a mullion at its centre', () => {
    const { container } = renderWall(patioRoom('start'), 'back')
    const patio = container.querySelector('g.el-patio')
    expect(patio?.querySelector('rect')?.getAttribute('width')).toBe('180')
    const mullion = patio?.querySelector('line.el-mullion')
    expect(mullion?.getAttribute('x1')).toBe('150')
    expect(mullion?.getAttribute('x2')).toBe('150')
  })

  it('titles the drawing by wall and size', () => {
    renderWall(blankLayout(), 'back')
    expect(screen.getByRole('img', { name: 'Back wall elevation, 300 cm by 250 cm' })).toBeTruthy()
  })

  it("marks the door's hinge on the right for the demo after's left wall", () => {
    const { container } = renderWall(demoAfterWs(), 'left')
    expect(container.querySelector('.el-door-swing')?.getAttribute('d')).toBe('M 202 50 L 300 150 L 202 250')
  })

  it('flags a face whose item fails a check', () => {
    const layout = {
      ...blankLayout(),
      items: [testItem({ id: 'a', label: 'Wardrobe A', w: 100, d: 60, h: 200 }), testItem({ id: 'b', label: 'Wardrobe B', x: 50, w: 100, d: 60, h: 200 })],
    }
    const { container } = renderWall(layout, 'back')
    expect(container.querySelectorAll('.el-face.flagged-fail')).toHaveLength(2)
  })

  it('flags only the desk top when a check names the whole workstation', () => {
    const { container } = renderWall(demoAfterWs(), 'back')
    const flagged = [...container.querySelectorAll('.el-face.flagged-warn')]
    expect(flagged.length).toBeGreaterThan(0)
    expect(flagged.every((g) => g.classList.contains('el-desk-top'))).toBe(true)
  })

  it('leaves out a label that would spill past its face', () => {
    const { container } = renderWall(demoAfterWs(), 'back')
    expect(container.querySelector('.el-monitor-panel .el-label')).toBeNull()
  })

  it('switches wall from the radio group', () => {
    const onWall = vi.fn()
    renderWall(blankLayout(), 'back', onWall)
    fireEvent.click(screen.getByRole('radio', { name: 'Right wall' }))
    expect(onWall).toHaveBeenCalledWith('right')
  })
})

describe('elevation symbols', () => {
  const shelfLayout = (): Layout => ({
    ...blankLayout(),
    openings: [],
    items: [testItem({ id: 'shelf', label: 'Bookshelf', kind: 'bookshelf', x: 50, y: 0, w: 80, d: 30, h: 180 })],
  })

  it('draws a bookshelf front on its face, between the face and its label', () => {
    const { container } = renderWall(shelfLayout(), 'back')
    const face = container.querySelector('g.el-face.el-furniture')!
    const inner = face.querySelector('svg[data-symbol="bookshelf"]')!
    expect([inner.getAttribute('x'), inner.getAttribute('y'), inner.getAttribute('width'), inner.getAttribute('height')]).toEqual(['50', '70', '80', '180'])
    const detail = face.querySelector('.el-detail')!
    expect(detail.getAttribute('aria-hidden')).toBe('true')
    expect(face.firstElementChild?.tagName.toLowerCase()).toBe('rect')
    expect(detail.previousElementSibling).toBe(face.firstElementChild)
    expect(detail.nextElementSibling?.classList.contains('el-label')).toBe(true)
  })

  it('draws the same bookshelf as a side profile where its side is in view', () => {
    const { container } = renderWall(shelfLayout(), 'left')
    expect(container.querySelector('svg[data-symbol="cabinet-side"]')).not.toBeNull()
    expect(container.querySelector('svg[data-symbol="bookshelf"]')).toBeNull()
  })

  it('draws the screens and tower fronts of a workstation seen from behind its user', () => {
    const { container } = renderWall(demoAfterWs(), 'back')
    expect(container.querySelectorAll('svg[data-symbol="monitor-panel"]')).toHaveLength(2)
    expect(container.querySelectorAll('svg[data-symbol="tower"]')).toHaveLength(2)
    expect(container.querySelector('.el-desk-top .el-detail')).toBeNull()
  })
})

describe('elevation detail switch', () => {
  const original = SVGSVGElement.prototype.getScreenCTM

  afterEach(() => {
    SVGSVGElement.prototype.getScreenCTM = original
  })

  function drawingAt(scale: number, detail?: 'auto' | 'always') {
    SVGSVGElement.prototype.getScreenCTM = () => ({ a: scale }) as DOMMatrix
    const scene = resolveScene(demoAfterWs())
    const { container } = render(<ElevationDrawing scene={scene} checks={[]} wall="back" units="cm" detail={detail} />)
    return container.querySelector('svg.elevation-drawing')!
  }

  it('is coarse below the threshold and fine at it', () => {
    expect(drawingAt(0.5).getAttribute('data-detail')).toBe('coarse')
    cleanup()
    expect(drawingAt(DETAIL_MIN_PX_PER_CM).getAttribute('data-detail')).toBe('fine')
  })

  it('is always fine when asked', () => {
    expect(drawingAt(0.5, 'always').getAttribute('data-detail')).toBe('fine')
  })
})
