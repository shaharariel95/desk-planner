// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { demoAfterWs, demoBeforeWs, testItem } from '../../domain/checks/testLayouts'
import { quadCentre } from '../../domain/geometry/shape'
import { blankLayout } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import type { Action } from '../../state/actions'
import { initialEditorState } from '../../state/reducer'
import { PlanView } from './PlanView'
import { LONG_PRESS_MS } from './useDrag'

beforeAll(() => {
  Element.prototype.setPointerCapture = () => {}
  SVGSVGElement.prototype.getScreenCTM = () => null
})

afterEach(cleanup)

describe('plan pointer interaction', () => {
  it('does not move an item that is clicked without dragging', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Drawer unit' }))
    const item = (): HTMLElement => screen.getByRole('button', { name: /^Drawer unit, 40 by 50 cm/ })
    fireEvent.keyDown(item(), { key: 'ArrowRight' })
    const before = item().getAttribute('aria-label')
    expect(before).toMatch(/at 131,/)
    fireEvent.pointerDown(item(), { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerUp(item(), { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    expect(item().getAttribute('aria-label')).toBe(before)
  })
})

describe('turned items in the plan', () => {
  function renderTurned(rotation: number) {
    const layout = { ...blankLayout(), openings: [], items: [testItem({ id: 'desk', label: 'Desk', x: 50, y: 40, w: 120, d: 60, rotation })] }
    const state = { ...initialEditorState(), layout, selectedId: null }
    const scene = resolveScene(layout)
    render(<PlanView scene={scene} checks={[]} state={state} dispatch={() => {}} description="" />)
    return { scene, item: screen.getByRole('button', { name: /^Desk,/ }) }
  }

  it('draws a turned item as its turned outline', () => {
    const { scene, item } = renderTurned(30)
    const body = item.querySelector('.item-body')!
    const c = quadCentre(scene.boxes[0]!.shape)
    expect(Number(body.getAttribute('width'))).toBeCloseTo(120, 9)
    expect(Number(body.getAttribute('height'))).toBeCloseTo(60, 9)
    expect(Number(body.getAttribute('x')) + 60).toBeCloseTo(c.x, 9)
    expect(Number(body.getAttribute('y')) + 30).toBeCloseTo(c.y, 9)
    expect(body.getAttribute('transform')).toBe(`rotate(30 ${c.x} ${c.y})`)
  })

  it('keeps the label upright', () => {
    const { item } = renderTurned(30)
    expect(item.querySelector('.item-label')!.getAttribute('transform')).toBeNull()
  })

  it('labels a turned item with its true size and angle', () => {
    expect(renderTurned(30).item.getAttribute('aria-label')).toMatch(/^Desk, 120 by 60 cm, turned 30°, at \d+, \d+$/)
    cleanup()
    const straight = renderTurned(0).item
    expect(straight.getAttribute('aria-label')).toBe('Desk, 120 by 60 cm, at 50, 40')
    expect(straight.querySelector('.item-body')!.getAttribute('transform')).toBeNull()
  })

  it('draws a turned workstation from its turned parts', () => {
    const base = demoAfterWs()
    const ws = base.workstations[0]!
    const layout = { ...base, workstations: [{ ...ws, placement: { x: 60, y: 40, rotation: 30 } }] }
    const state = { ...initialEditorState(), layout, selectedId: null }
    render(<PlanView scene={resolveScene(layout)} checks={[]} state={state} dispatch={() => {}} description="" />)
    const group = screen.getByRole('button', { name: /^Workstation, 155 by 80 cm, turned 30°/ })
    const desk = group.querySelector('.ws-desk-top')!
    expect(desk.getAttribute('transform')).toMatch(/^rotate\(30 /)
    expect(Number(desk.getAttribute('width'))).toBeCloseTo(155, 9)
  })
})

describe('workstation in the plan', () => {
  function renderWs() {
    const actions: Action[] = []
    const state = { ...initialEditorState(), layout: demoAfterWs(), selectedId: null }
    const scene = resolveScene(state.layout)
    render(<PlanView scene={scene} checks={[]} state={state} dispatch={(a) => actions.push(a)} description="" />)
    return { actions, ws: screen.getByRole('button', { name: /^Workstation, 155 by 80 cm, at 119, 0/ }) }
  }

  it('is one button, with no separately focusable parts', () => {
    renderWs()
    expect(screen.queryByRole('button', { name: /Left leg|Tower 1|Chair/ })).toBeNull()
  })

  it('draws parts under the desk dashed, but not the chair in front of it', () => {
    const { ws } = renderWs()
    expect(ws.querySelector('.ws-tower')?.classList.contains('ws-under')).toBe(true)
    expect(ws.querySelector('.ws-chair')?.classList.contains('ws-under')).toBe(false)
  })

  it('nudges, rotates and removes the whole workstation from the keyboard', () => {
    const { actions, ws } = renderWs()
    fireEvent.keyDown(ws, { key: 'ArrowLeft', shiftKey: true })
    fireEvent.keyDown(ws, { key: 'r' })
    fireEvent.keyDown(ws, { key: 'Delete' })
    expect(actions.filter((a) => a.type !== 'select')).toEqual([
      { type: 'nudgeWorkstation', id: 'ws', dx: -10, dy: 0 },
      { type: 'rotateWorkstation', id: 'ws', step: 90 },
      { type: 'removeWorkstation', id: 'ws' },
    ])
  })

  it('drags the whole workstation with moveWorkstation', () => {
    const { actions, ws } = renderWs()
    fireEvent.pointerDown(ws, { button: 0, pointerId: 1, clientX: 200, clientY: 40 })
    fireEvent.pointerMove(ws, { button: 0, pointerId: 1, clientX: 180, clientY: 60 })
    fireEvent.pointerUp(ws, { button: 0, pointerId: 1, clientX: 180, clientY: 60 })
    const moves = actions.filter((a) => a.type === 'moveWorkstation')
    expect(moves).toHaveLength(1)
    expect(moves[0]).toMatchObject({ id: 'ws' })
  })
})

describe('touch drags', () => {
  function renderWs() {
    const actions: Action[] = []
    const state = { ...initialEditorState(), layout: demoAfterWs(), selectedId: null }
    render(<PlanView scene={resolveScene(state.layout)} checks={[]} state={state} dispatch={(a) => actions.push(a)} description="" />)
    const ws = screen.getByRole('button', { name: /^Workstation, 155 by 80 cm/ })
    const moves = () => actions.filter((a) => a.type === 'moveWorkstation')
    return { ws, moves }
  }

  const touch = { button: 0, pointerId: 1, pointerType: 'touch' }

  afterEach(() => {
    vi.useRealTimers()
  })

  it('ignores a quick swipe that starts on an item', () => {
    vi.useFakeTimers()
    const { ws, moves } = renderWs()
    fireEvent.pointerDown(ws, { ...touch, clientX: 200, clientY: 40 })
    fireEvent.pointerMove(ws, { ...touch, clientX: 200, clientY: 120 })
    vi.advanceTimersByTime(LONG_PRESS_MS + 50)
    fireEvent.pointerMove(ws, { ...touch, clientX: 200, clientY: 160 })
    fireEvent.pointerUp(ws, { ...touch, clientX: 200, clientY: 160 })
    expect(moves()).toEqual([])
  })

  it('moves an item after a long press, committing once on release', () => {
    vi.useFakeTimers()
    const { ws, moves } = renderWs()
    fireEvent.pointerDown(ws, { ...touch, clientX: 200, clientY: 40 })
    vi.advanceTimersByTime(LONG_PRESS_MS)
    fireEvent.pointerMove(ws, { ...touch, clientX: 180, clientY: 60 })
    fireEvent.pointerMove(ws, { ...touch, clientX: 170, clientY: 70 })
    fireEvent.pointerUp(ws, { ...touch, clientX: 170, clientY: 70 })
    expect(moves()).toHaveLength(1)
  })

  it('keeps a long press going through small finger drift', () => {
    vi.useFakeTimers()
    const { ws, moves } = renderWs()
    fireEvent.pointerDown(ws, { ...touch, clientX: 200, clientY: 40 })
    fireEvent.pointerMove(ws, { ...touch, clientX: 206, clientY: 44 })
    vi.advanceTimersByTime(LONG_PRESS_MS)
    fireEvent.pointerMove(ws, { ...touch, clientX: 170, clientY: 70 })
    fireEvent.pointerUp(ws, { ...touch, clientX: 170, clientY: 70 })
    expect(moves()).toHaveLength(1)
  })
})

describe('ghost layout', () => {
  it('draws the ghost layout behind the live one, hidden from assistive tech', () => {
    const state = { ...initialEditorState(), layout: demoAfterWs() }
    const ghost = { scene: resolveScene(demoBeforeWs()), name: 'Before' }
    const { container } = render(
      <PlanView scene={resolveScene(state.layout)} checks={[]} state={state} dispatch={() => {}} description="Room." ghost={ghost} />,
    )
    const layer = container.querySelector('g.ghost')!
    expect(layer.getAttribute('aria-hidden')).toBe('true')
    expect(layer.querySelectorAll('rect').length).toBeGreaterThan(3)
    const live = container.querySelector('g.workstation')!
    expect(layer.compareDocumentPosition(live) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(container.querySelector('desc')?.textContent).toBe('Room. Ghost: the Before layout.')
  })
})
