// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { defaultWorkstation } from '../../data/workstation'
import { demoAfterWs, demoBeforeWs, lRoom, patioRoom, testItem } from '../../domain/checks/testLayouts'
import { quadCentre } from '../../domain/geometry/shape'
import { useReducer } from 'react'
import { blankLayout, type Layout } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { rectRoom } from '../../domain/walls'
import type { Action } from '../../state/actions'
import { historyReducer, initialHistory } from '../../state/history'
import { initialEditorState } from '../../state/reducer'
import { DETAIL_MIN_PX_PER_CM } from './ItemDetail'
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

  it('draws the cable run from the nearest socket to the desk, hidden from screen readers', () => {
    const socket = { id: 's', kind: 'socket' as const, wall: 'back', offset: 50, width: 8, z: 30, height: 8, protrusion: 1 }
    const layout = { ...blankLayout(), openings: [], wallFeatures: [socket], workstations: [defaultWorkstation('ws', { x: 100, y: 0 })] }
    const scene = resolveScene(layout)
    const { container } = render(<PlanView scene={scene} checks={[]} state={{ ...initialEditorState(), layout }} dispatch={() => {}} description="" />)
    const cable = container.querySelector('line.cable')!
    expect([cable.getAttribute('x1'), cable.getAttribute('y1'), cable.getAttribute('x2')]).toEqual(['54', '0.5', String(scene.workstations[0]!.footprint.x)])
    expect(cable.closest('[aria-hidden="true"]')).not.toBeNull()
  })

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

describe('rotate knob', () => {
  function renderKnob(selectedId: string) {
    const actions: Action[] = []
    const base = demoAfterWs()
    const layout = { ...base, items: [...base.items, testItem({ id: 'desk', label: 'Desk', x: 60, y: 150, w: 120, d: 60 })] }
    const state = { ...initialEditorState(), layout, selectedId }
    const { container } = render(
      <PlanView scene={resolveScene(layout)} checks={[]} state={state} dispatch={(a) => actions.push(a)} description="Plan" />,
    )
    return { actions, knob: container.querySelector('[data-testid="rotate-knob"]') }
  }

  function dragKnob(knob: Element, to: { x: number; y: number }): void {
    const hit = knob.querySelector('.knob-hit')!
    const x = Number(hit.getAttribute('cx'))
    const y = Number(hit.getAttribute('cy'))
    fireEvent.pointerDown(hit, { button: 0, pointerId: 1, clientX: x, clientY: y })
    fireEvent.pointerMove(hit, { pointerId: 1, clientX: to.x, clientY: to.y })
  }

  it('shows the knob only on a selected floor item', () => {
    const { knob } = renderKnob('desk')
    expect(knob?.getAttribute('aria-hidden')).toBe('true')
    expect(knob?.querySelectorAll('[tabindex]')).toHaveLength(0)
    cleanup()
    expect(renderKnob('shelf').knob).toBeNull()
    cleanup()
    expect(renderKnob('ws').knob).not.toBeNull()
  })

  it('puts the knob above the back edge, square to it', () => {
    const hit = renderKnob('desk').knob!.querySelector('.knob-hit')!
    expect(Number(hit.getAttribute('cx'))).toBeCloseTo(120, 9)
    expect(Number(hit.getAttribute('cy'))).toBeCloseTo(150 - 24, 9)
    expect(Number(hit.getAttribute('r'))).toBeGreaterThanOrEqual(12)
  })

  it('turns the item when the knob is dragged, without moving it', () => {
    const { actions, knob } = renderKnob('desk')
    dragKnob(knob!, { x: 220, y: 180 })
    fireEvent.pointerUp(knob!.querySelector('.knob-hit')!, { pointerId: 1 })
    const turns = actions.filter((a) => a.type === 'turnItem')
    expect(turns).toEqual([{ type: 'turnItem', id: 'desk', rotation: 90, gesture: expect.any(String) }])
    expect(actions.some((a) => a.type === 'moveItem' || a.type === 'select')).toBe(false)
  })

  it('turns a workstation with its own action', () => {
    const { actions, knob } = renderKnob('ws')
    dragKnob(knob!, { x: 1000, y: 40 })
    expect(actions.filter((a) => a.type === 'turnWorkstation')).toHaveLength(1)
  })

  it('Shift+R turns by 15° and R by a right angle', () => {
    const { actions } = renderKnob('desk')
    const desk = screen.getByRole('button', { name: /^Desk,/ })
    fireEvent.keyDown(desk, { key: 'R', shiftKey: true })
    fireEvent.keyDown(desk, { key: 'r' })
    const ws = screen.getByRole('button', { name: /^Workstation,/ })
    fireEvent.keyDown(ws, { key: 'R', shiftKey: true })
    expect(actions.filter((a) => a.type === 'rotateItem' || a.type === 'rotateWorkstation')).toEqual([
      { type: 'rotateItem', id: 'desk', step: 15 },
      { type: 'rotateItem', id: 'desk', step: 90 },
      { type: 'rotateWorkstation', id: 'ws', step: 15 },
    ])
  })

  it('puts the start angle back when Escape is pressed mid-drag', () => {
    const { actions, knob } = renderKnob('desk')
    dragKnob(knob!, { x: 220, y: 180 })
    fireEvent.keyDown(window, { key: 'Escape' })
    const turns = actions.filter((a) => a.type === 'turnItem')
    expect(turns.map((a) => (a.type === 'turnItem' ? a.rotation : null))).toEqual([90, 0])
    expect(new Set(turns.map((a) => (a.type === 'turnItem' ? a.gesture : null))).size).toBe(1)
    expect(actions.some((a) => a.type === 'select')).toBe(false)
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

describe('corner handles', () => {
  function Harness({ layout }: { layout: Layout }) {
    const [h, send] = useReducer(historyReducer, initialHistory({ ...initialEditorState(), layout, editingRoom: true }))
    return (
      <>
        <PlanView
          scene={resolveScene(h.present.layout)}
          checks={[]}
          state={h.present}
          dispatch={(action) => send({ type: 'edit', action, at: Date.now() })}
          description="Room."
        />
        <output data-testid="corners">{JSON.stringify(h.present.layout.room.corners.map((c) => [c.id, c.x, c.y]))}</output>
        <button type="button" onClick={() => send({ type: 'undo' })}>
          Undo
        </button>
      </>
    )
  }

  const rect = (): Layout => ({ ...blankLayout(), room: rectRoom(274, 300, 250), openings: [] })
  const corners = (): [string, number, number][] => JSON.parse(screen.getByTestId('corners').textContent ?? '[]')
  const rightCorner = () => screen.getByRole('button', { name: /^Corner of the back wall and the right wall/ })

  it('shows the handles when room editing is switched on', () => {
    render(<App />)
    const toggle = screen.getByRole('button', { name: 'Edit room shape' })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryAllByRole('button', { name: /^Corner of / })).toHaveLength(0)
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('button', { name: /^Corner of / })).toHaveLength(4)
    expect(screen.getAllByRole('button', { name: /^Add a corner to / })).toHaveLength(4)
  })

  it('moves a corner with the arrow keys, and Shift moves it 10 cm', () => {
    render(<Harness layout={rect()} />)
    expect(rightCorner().getAttribute('aria-label')).toBe('Corner of the back wall and the right wall, at 274, 0')
    fireEvent.keyDown(rightCorner(), { key: 'ArrowRight' })
    expect(corners()[1]).toEqual(['right', 275, 0])
    fireEvent.keyDown(rightCorner(), { key: 'ArrowDown', shiftKey: true })
    expect(corners()[1]).toEqual(['right', 275, 10])
  })

  it('removes a corner with Delete, but never below three', () => {
    render(<Harness layout={rect()} />)
    fireEvent.keyDown(rightCorner(), { key: 'Delete' })
    expect(corners()).toHaveLength(3)
    fireEvent.keyDown(screen.getAllByRole('button', { name: /^Corner of / })[0]!, { key: 'Delete' })
    expect(corners()).toHaveLength(3)
  })

  it('adds a corner in the middle of a wall', () => {
    render(<Harness layout={rect()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add a corner to the back wall' }))
    expect(corners()).toHaveLength(5)
    expect(corners()[1]?.slice(1)).toEqual([137, 0])
  })

  it('drags a corner as one undo step, and Escape puts it back', () => {
    const { container } = render(<Harness layout={rect()} />)
    const hit = () => rightCorner().querySelector('.corner-hit')!
    fireEvent.pointerDown(hit(), { button: 0, pointerId: 1, clientX: 274, clientY: 0 })
    fireEvent.pointerMove(hit(), { pointerId: 1, clientX: 290, clientY: 5 })
    fireEvent.pointerMove(hit(), { pointerId: 1, clientX: 300, clientY: 10 })
    fireEvent.pointerUp(hit(), { pointerId: 1 })
    expect(corners()[1]).toEqual(['right', 300, 10])
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(corners()[1]).toEqual(['right', 274, 0])
    fireEvent.pointerDown(hit(), { button: 0, pointerId: 2, clientX: 274, clientY: 0 })
    fireEvent.pointerMove(hit(), { pointerId: 2, clientX: 290, clientY: 5 })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(corners()[1]).toEqual(['right', 274, 0])
    expect(container.querySelector('[data-testid="rotate-knob"]')).toBeNull()
  })

  const band = (name: RegExp) => screen.getByRole('button', { name })

  it('drags a wall as one undo step, and Escape puts it back', () => {
    render(<Harness layout={rect()} />)
    const back = () => band(/^Back wall, /)
    fireEvent.pointerDown(back(), { button: 0, pointerId: 1, clientX: 100, clientY: -5 })
    fireEvent.pointerMove(back(), { pointerId: 1, clientX: 101, clientY: 5 })
    fireEvent.pointerMove(back(), { pointerId: 1, clientX: 102, clientY: 15 })
    fireEvent.pointerUp(back(), { pointerId: 1 })
    expect(corners().slice(0, 2)).toEqual([
      ['back', 0, 20],
      ['right', 274, 20],
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(corners()[0]).toEqual(['back', 0, 0])
    fireEvent.pointerDown(back(), { button: 0, pointerId: 2, clientX: 100, clientY: -5 })
    fireEvent.pointerMove(back(), { pointerId: 2, clientX: 100, clientY: 25 })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(corners()[0]).toEqual(['back', 0, 0])
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(corners()[0]).toEqual(['back', 0, 0])
  })

  it('moves a wall with the arrow keys while editing the room', () => {
    render(<Harness layout={rect()} />)
    const right = () => band(/^Right wall, /)
    fireEvent.keyDown(right(), { key: 'ArrowLeft' })
    expect(corners()[1]).toEqual(['right', 273, 0])
    fireEvent.keyDown(right(), { key: 'ArrowRight', shiftKey: true })
    expect(corners()[1]).toEqual(['right', 283, 0])
    fireEvent.keyDown(right(), { key: 'ArrowUp' })
    expect(corners()[1]).toEqual(['right', 283, 0])
  })

  it('does not move a wall when room editing is off', () => {
    render(<App />)
    const back = () => band(/^Back wall, /)
    fireEvent.pointerDown(back(), { button: 0, pointerId: 1, clientX: 100, clientY: -5 })
    fireEvent.pointerMove(back(), { pointerId: 1, clientX: 100, clientY: 25 })
    fireEvent.pointerUp(back(), { pointerId: 1 })
    fireEvent.keyDown(back(), { key: 'ArrowDown' })
    expect(back().getAttribute('aria-label')).toBe('Back wall, 300 cm, from 0, 0 to 300, 0')
  })
})

describe('selecting a wall', () => {
  const backWall = () => screen.getByRole('button', { name: 'Back wall, 300 cm, from 0, 0 to 300, 0' })

  it('selects a wall by clicking its band, shows its data, and Escape clears it', () => {
    render(<App />)
    expect(backWall().getAttribute('aria-pressed')).toBe('false')
    fireEvent.pointerDown(backWall(), { button: 0, pointerId: 1, clientX: 100, clientY: -5 })
    expect(backWall().getAttribute('aria-pressed')).toBe('true')
    const panel = screen.getByRole('heading', { name: 'Selected: Back wall' }).closest('section')!
    expect(panel.textContent).toContain('Starts at x 0 cm, y 0 cm and ends at x 300 cm, y 0 cm.')
    fireEvent.keyDown(backWall(), { key: 'Escape' })
    expect(backWall().getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Selected: Back wall' })).toBeNull()
  })

  it('Enter or Space selects a wall again after Escape cleared it', () => {
    render(<App />)
    fireEvent.focus(backWall())
    fireEvent.keyDown(backWall(), { key: 'Escape' })
    expect(backWall().getAttribute('aria-pressed')).toBe('false')
    fireEvent.keyDown(backWall(), { key: 'Enter' })
    expect(backWall().getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(backWall(), { key: 'Escape' })
    fireEvent.keyDown(backWall(), { key: ' ' })
    expect(backWall().getAttribute('aria-pressed')).toBe('true')
  })

  it('names the Split and Remove buttons once: in the Room section, not again under the selected wall', () => {
    render(<App />)
    fireEvent.focus(backWall())
    const selected = screen.getByRole('heading', { name: 'Selected: Back wall' }).closest('section')!
    expect(selected.querySelectorAll('button')).toHaveLength(0)
    expect(screen.getAllByRole('button', { name: 'Split the back wall' })).toHaveLength(1)
  })

  it("does not carry one wall's typed length or error over to the next selected wall", () => {
    render(<App />)
    fireEvent.focus(backWall())
    const section = () => screen.getByRole('heading', { name: /^Selected: / }).closest('section')!
    const length = () => section().querySelector('input')!
    fireEvent.change(length(), { target: { value: '5' } })
    fireEvent.blur(length())
    expect(section().textContent).toContain('at least 20 cm')
    fireEvent.focus(screen.getByRole('button', { name: /^Right wall, / }))
    expect(section().textContent).not.toContain('at least 20 cm')
    expect(length().value).toBe('300')
  })

  it('focusing a wall band selects it, and selecting an item clears it', () => {
    render(<App />)
    fireEvent.focus(backWall())
    expect(backWall().getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Drawer unit' }))
    expect(backWall().getAttribute('aria-pressed')).toBe('false')
  })
})

describe('sliding things along their wall', () => {
  const picture = testItem({ id: 'pic', kind: 'picture', label: 'Picture', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'front', offset: 100, z: 120 } })
  const mounted = (): Layout => ({
    ...blankLayout(),
    room: rectRoom(274, 300, 250),
    openings: [{ kind: 'window', id: 'w', wall: 'back', offset: 87, width: 100, sill: 90, height: 120 }],
    items: [picture],
  })

  function Harness() {
    const [h, send] = useReducer(historyReducer, initialHistory({ ...initialEditorState(), layout: mounted() }))
    return (
      <>
        <PlanView scene={resolveScene(h.present.layout)} checks={[]} state={h.present} dispatch={(action) => send({ type: 'edit', action, at: Date.now() })} description="Room." />
        <output data-testid="offsets">{JSON.stringify([h.present.layout.openings[0]?.offset, h.present.layout.items[0]?.wall?.offset, h.past.length])}</output>
        <button type="button" onClick={() => send({ type: 'undo' })}>
          Undo
        </button>
      </>
    )
  }

  const offsets = (): [number, number, number] => JSON.parse(screen.getByTestId('offsets').textContent ?? '[]')
  const windowTarget = () => screen.getByRole('button', { name: /^Window on the back wall, 100 cm wide, / })

  it('Enter selects a window again after Escape cleared it', () => {
    render(<Harness />)
    fireEvent.focus(windowTarget())
    fireEvent.keyDown(windowTarget(), { key: 'Escape' })
    expect(windowTarget().getAttribute('aria-pressed')).toBe('false')
    fireEvent.keyDown(windowTarget(), { key: 'Enter' })
    expect(windowTarget().getAttribute('aria-pressed')).toBe('true')
  })

  it('drags a window along its wall as one undo step, and Escape puts it back', () => {
    render(<Harness />)
    expect(windowTarget().getAttribute('aria-label')).toBe('Window on the back wall, 100 cm wide, 87 cm from the corner with the left wall')
    fireEvent.pointerDown(windowTarget(), { button: 0, pointerId: 1, clientX: 150, clientY: -5 })
    fireEvent.pointerMove(windowTarget(), { pointerId: 1, clientX: 165, clientY: -4 })
    fireEvent.pointerMove(windowTarget(), { pointerId: 1, clientX: 180, clientY: 2 })
    fireEvent.pointerUp(windowTarget(), { pointerId: 1, clientX: 180, clientY: 2 })
    expect(offsets()).toEqual([117, 100, 1])
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(offsets()).toEqual([87, 100, 0])
    fireEvent.pointerDown(windowTarget(), { button: 0, pointerId: 2, clientX: 150, clientY: -5 })
    fireEvent.pointerMove(windowTarget(), { pointerId: 2, clientX: 170, clientY: -5 })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(offsets()).toEqual([87, 100, 0])
  })

  it('slides a wall item along its wall with the arrow keys', () => {
    render(<Harness />)
    const pic = screen.getByRole('button', { name: /^Picture,/ })
    fireEvent.keyDown(pic, { key: 'ArrowRight' })
    expect(offsets()[1]).toBe(99)
    fireEvent.keyDown(pic, { key: 'ArrowLeft', shiftKey: true })
    expect(offsets()[1]).toBe(109)
    fireEvent.keyDown(pic, { key: 'ArrowUp' })
    expect(offsets()[1]).toBe(109)
  })

  it('a click on a mount selects it without moving it', () => {
    render(<Harness />)
    fireEvent.pointerDown(windowTarget(), { button: 0, pointerId: 1, clientX: 150, clientY: -5 })
    fireEvent.pointerMove(windowTarget(), { pointerId: 1, clientX: 151, clientY: -5 })
    fireEvent.pointerUp(windowTarget(), { pointerId: 1, clientX: 151, clientY: -5 })
    expect(windowTarget().getAttribute('aria-pressed')).toBe('true')
    expect(offsets()).toEqual([87, 100, 0])
  })
})

describe('room outline', () => {
  function renderL() {
    const layout = {
      ...blankLayout(),
      room: lRoom(),
      openings: [{ kind: 'window' as const, id: 'win', wall: 'c3', offset: 40, width: 60, sill: 90, height: 120 }],
    }
    const state = { ...initialEditorState(), layout }
    return render(<PlanView scene={resolveScene(layout)} checks={[]} state={state} dispatch={() => {}} description="Room." />)
  }

  it('draws an L as a six-cornered floor with its walls around it', () => {
    const { container } = renderL()
    expect(container.querySelector('polygon.floor')?.getAttribute('points')?.trim().split(/\s+/)).toHaveLength(6)
    expect(container.querySelector('title')?.textContent).toBe('Plan view of the room, 6 walls, 300 by 300 cm overall')
  })

  it('draws a patio door as a cut with two sliding panes', () => {
    const layout = patioRoom('start')
    const state = { ...initialEditorState(), layout }
    const { container } = render(<PlanView scene={resolveScene(layout)} checks={[]} state={state} dispatch={() => {}} description="Room." />)
    const patios = container.querySelectorAll('g.patio')
    expect(patios).toHaveLength(1)
    expect(patios[0]!.querySelectorAll('.opening-cut')).toHaveLength(1)
    expect(patios[0]!.querySelectorAll('line')).toHaveLength(2)
  })

  it('draws a window turned to its wall', () => {
    const { container } = renderL()
    expect(container.querySelector('g.window')?.getAttribute('transform')).toMatch(/rotate\(90 /)
  })

  it('keeps the rectangle title', () => {
    const state = initialEditorState()
    const { container } = render(<PlanView scene={resolveScene(state.layout)} checks={[]} state={state} dispatch={() => {}} description="Room." />)
    expect(container.querySelector('title')?.textContent).toBe('Plan view of the room, 300 by 300 cm')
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

describe('plan symbols', () => {
  function renderItems() {
    const items = [
      testItem({ id: 'shelf', label: 'Bookshelf', kind: 'bookshelf', x: 50, y: 40, w: 80, d: 30 }),
      testItem({ id: 'stand', label: 'Nightstand', kind: 'nightstand', x: 200, y: 40, w: 45, d: 40 }),
      testItem({ id: 'rug', label: 'Rug', kind: 'rug', layer: 'rug', x: 100, y: 200, w: 160, d: 100 }),
    ]
    const layout = { ...blankLayout(), openings: [], items }
    const state = { ...initialEditorState(), layout, selectedId: null }
    const result = render(<PlanView scene={resolveScene(layout)} checks={[]} state={state} dispatch={() => {}} description="" />)
    return { ...result, item: (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) }) }
  }

  const follows = (a: Element, b: Element): boolean => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

  it('draws a symbol inside a bookshelf, between its body and its label', () => {
    const shelf = renderItems().item('Bookshelf')
    const detail = shelf.querySelector('.plan-detail')!
    expect(detail.querySelector('svg[data-symbol="bookshelf"]')).not.toBeNull()
    expect(follows(shelf.querySelector('.item-body')!, detail)).toBe(true)
    expect(follows(detail, shelf.querySelector('.item-label')!)).toBe(true)
  })

  it('draws a nightstand and a rug with their own symbols', () => {
    const { item } = renderItems()
    expect(item('Nightstand').querySelector('svg[data-symbol="nightstand"]')).not.toBeNull()
    expect(item('Rug').querySelector('svg[data-symbol="rug"]')).not.toBeNull()
  })

  it('draws each workstation part with its own symbol, right after its outline', () => {
    const state = { ...initialEditorState(), layout: demoAfterWs(), selectedId: null }
    render(<PlanView scene={resolveScene(state.layout)} checks={[]} state={state} dispatch={() => {}} description="" />)
    const ws = screen.getByRole('button', { name: /^Workstation, 155 by 80 cm/ })
    for (const name of ['desk-top', 'chair', 'leg', 'tower']) {
      expect(ws.querySelector(`svg[data-symbol="${name}"]`), name).not.toBeNull()
    }
    expect(ws.querySelector('.ws-chair')!.nextElementSibling?.querySelector('svg[data-symbol="chair"]')).not.toBeNull()
  })

  it('moves the symbol with an item being dragged', () => {
    const shelf = renderItems().item('Bookshelf')
    fireEvent.pointerDown(shelf, { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(shelf, { button: 0, pointerId: 1, clientX: 140, clientY: 130 })
    const body = shelf.querySelector('.item-body')!
    const cx = Number(body.getAttribute('x')) + Number(body.getAttribute('width')) / 2
    const cy = Number(body.getAttribute('y')) + Number(body.getAttribute('height')) / 2
    expect(cx).not.toBe(90)
    expect(shelf.querySelector('.plan-detail')!.getAttribute('transform')).toBe(`rotate(0 ${cx} ${cy})`)
  })

  it('keeps the ghost layout plain', () => {
    const state = { ...initialEditorState(), layout: demoAfterWs() }
    const ghost = { scene: resolveScene(demoBeforeWs()), name: 'Before' }
    const { container } = render(<PlanView scene={resolveScene(state.layout)} checks={[]} state={state} dispatch={() => {}} description="" ghost={ghost} />)
    expect(container.querySelector('g.ghost .plan-detail')).toBeNull()
  })
})

describe('detail switch', () => {
  function renderAt(scale: number, detail?: 'auto' | 'always') {
    SVGSVGElement.prototype.getScreenCTM = () => ({ a: scale }) as DOMMatrix
    const state = { ...initialEditorState(), layout: demoAfterWs() }
    const { container } = render(
      <PlanView scene={resolveScene(state.layout)} checks={[]} state={state} dispatch={() => {}} description="" detail={detail} />,
    )
    return container.querySelector('svg.plan')!
  }

  afterEach(() => {
    SVGSVGElement.prototype.getScreenCTM = () => null
  })

  it('marks the plan coarse below the threshold', () => {
    expect(renderAt(0.5).getAttribute('data-detail')).toBe('coarse')
  })

  it('marks the plan fine at and above the threshold', () => {
    expect(renderAt(DETAIL_MIN_PX_PER_CM).getAttribute('data-detail')).toBe('fine')
    cleanup()
    expect(renderAt(1.2).getAttribute('data-detail')).toBe('fine')
  })

  it('never goes coarse when detail is always', () => {
    expect(renderAt(0.5, 'always').getAttribute('data-detail')).toBe('fine')
  })

  it('keeps the symbols in the DOM when coarse, for export', () => {
    expect(renderAt(0.5).querySelector('svg[data-symbol]')).not.toBeNull()
  })
})
