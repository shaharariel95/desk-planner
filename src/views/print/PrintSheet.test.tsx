// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadElevation } from '../elevation/loadElevation'
import { runChecks } from '../../domain/checks/runChecks'
import { demoAfterWs, lRoom } from '../../domain/checks/testLayouts'
import { blankLayout } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { rectRoom } from '../../domain/walls'
import { initialEditorState } from '../../state/reducer'
import { STATUS_WORD } from '../../ui/announceChanges'
import { PrintSheet } from './PrintSheet'

beforeAll(() => loadElevation())
afterEach(cleanup)

function renderSheet(layout = demoAfterWs()) {
  const state = initialEditorState()
  const scene = resolveScene(layout, state.person)
  const checks = runChecks(scene, state.power)
  const view = render(<PrintSheet scene={scene} checks={checks} units="cm" layout={layout} />)
  return { ...view, checks }
}

describe('PrintSheet', () => {
  it('lists every check as text on the sheet', () => {
    const { checks, container } = renderSheet()
    expect(checks.length).toBeGreaterThan(3)
    const text = container.querySelector('.print-checks')!.textContent ?? ''
    for (const c of checks) {
      expect(text).toContain(`${STATUS_WORD[c.status]}: ${c.title}`)
    }
  })

  it('labels the plan with its scale', () => {
    const { container } = renderSheet()
    expect(screen.getAllByText('Scale 1:20').length).toBeGreaterThan(0)
    const plan = container.querySelector('.print-plan svg') as SVGSVGElement
    expect(plan.style.width).toBe(`${(274 + 60) / 2}mm`)
    const bar = container.querySelector('.scale-bar svg') as SVGSVGElement
    expect(bar.style.width).toBe('50mm')
    expect(container.querySelector('.scale-bar')!.textContent).toBe('050 cm1 m')
  })

  it('says not to scale when the room is too big', () => {
    const layout = { ...demoAfterWs(), room: rectRoom(1200, 900, 250) }
    renderSheet(layout)
    expect(screen.getAllByText('Not to scale').length).toBeGreaterThan(0)
  })

  it('shows all four elevations', () => {
    renderSheet()
    for (const wall of ['Back', 'Right', 'Front', 'Left']) {
      expect(screen.getByRole('img', { name: new RegExp(`^${wall} wall elevation`) })).toBeTruthy()
    }
    expect(screen.getByText('Scale 1:50')).toBeTruthy()
  })

  it('shows an elevation for every wall of an L', () => {
    renderSheet({ ...blankLayout(), room: lRoom(), openings: [] })
    expect(screen.getAllByRole('img', { name: / elevation, / })).toHaveLength(6)
    expect(screen.getByRole('img', { name: /^Wall 3 elevation, 150 cm by 250 cm/ })).toBeTruthy()
  })

  it('gives an L its wall count, overall size and true floor area', () => {
    renderSheet({ ...blankLayout(), room: lRoom(), openings: [] })
    const block = screen.getAllByLabelText('Drawing details')[0]!
    expect(block.textContent).toContain('6 walls, 300 cm × 300 cm overall')
    expect(block.textContent).toContain('6.8 m²')
  })

  it('keeps a rectangle’s title block as it was', () => {
    renderSheet()
    const block = screen.getAllByLabelText('Drawing details')[0]!
    expect(block.textContent).toContain('274 cm × 300 cm')
    expect(block.textContent).toContain('8.2 m²')
  })
})

describe('PrintSheet detail', () => {
  const original = SVGSVGElement.prototype.getScreenCTM

  afterEach(() => {
    SVGSVGElement.prototype.getScreenCTM = original
  })

  it('prints the plan with its symbols however small the screen draws it', () => {
    SVGSVGElement.prototype.getScreenCTM = () => ({ a: 0.5 }) as DOMMatrix
    const { container } = renderSheet()
    expect(container.querySelector('.print-plan svg.plan')!.getAttribute('data-detail')).toBe('fine')
  })
})

describe('PrintSheet elevation detail', () => {
  const original = SVGSVGElement.prototype.getScreenCTM

  afterEach(() => {
    SVGSVGElement.prototype.getScreenCTM = original
  })

  it('prints every elevation with its symbols however small the screen draws it', () => {
    SVGSVGElement.prototype.getScreenCTM = () => ({ a: 0.5 }) as DOMMatrix
    const { container } = renderSheet()
    const drawings = [...container.querySelectorAll('.print-elevations svg.elevation-drawing')]
    expect(drawings.length).toBeGreaterThan(0)
    expect(drawings.every((d) => d.getAttribute('data-detail') === 'fine')).toBe(true)
  })
})
