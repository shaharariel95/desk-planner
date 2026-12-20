// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'
import { lRoom } from '../domain/checks/testLayouts'
import { roomPolygon, pointInPolygon } from '../domain/geometry/polygon'
import { blankLayout, type Layout } from '../domain/model'
import { rectRoom } from '../domain/walls'
import { initialEditorState } from '../state/reducer'

afterEach(cleanup)

function renderRoom(layout: Layout) {
  return render(<App initial={{ ...initialEditorState(), layout }} />)
}

const rect = (): Layout => ({
  ...blankLayout(),
  room: rectRoom(274, 300, 250),
  openings: [{ id: 'door', kind: 'door', wall: 'back', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' }],
})

const wallGroup = (name: string): HTMLElement => screen.getByRole('group', { name })
const field = (wall: string, label: string): HTMLInputElement => within(wallGroup(wall)).getByLabelText(label) as HTMLInputElement
const roomPanel = (): HTMLElement => screen.getByRole('region', { name: 'Room' })
const width = (): HTMLInputElement => within(roomPanel()).getByLabelText('Width') as HTMLInputElement
const hintOf = (input: HTMLElement): string | null | undefined => document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent

describe('patio doors in the panel', () => {
  it('adds one with a choice of which half slides open', () => {
    renderRoom(rect())
    fireEvent.click(screen.getByRole('button', { name: 'Add patio door' }))
    const patio = screen.getByRole('group', { name: 'Patio door 2' })
    const slides = within(patio).getByLabelText('Slides open') as HTMLSelectElement
    expect([...slides.options].map((o) => o.textContent)).toEqual(['By the back wall', 'By the front wall'])
  })
})

describe('the Walls list', () => {
  it('keeps Width and Depth on a rectangle', () => {
    renderRoom(rect())
    fireEvent.change(width(), { target: { value: '280' } })
    expect(field('Back wall', 'Length').value).toBe('280')
    expect((within(roomPanel()).getByLabelText('Depth') as HTMLInputElement).value).toBe('300')
  })

  it('sets a wall length', () => {
    renderRoom(rect())
    fireEvent.change(field('Back wall', 'Length'), { target: { value: '300' } })
    expect(width().value).toBe('300')
  })

  it('drops Width and Depth once a corner is not square', () => {
    renderRoom(rect())
    expect(field('Right wall', 'Corner angle').value).toBe('90')
    fireEvent.change(field('Right wall', 'Corner angle'), { target: { value: '80' } })
    expect(field('Right wall', 'Corner angle').value).toBe('80')
    expect(within(roomPanel()).queryByLabelText('Width')).toBeNull()
    expect(within(roomPanel()).queryByLabelText('Depth')).toBeNull()
  })

  it('splits a wall, and the new wall can hold a door', () => {
    renderRoom(rect())
    fireEvent.click(screen.getByRole('button', { name: 'Split the back wall' }))
    expect(wallGroup('Wall 1')).toBeTruthy()
    const door = screen.getByRole('group', { name: 'Door 1' })
    const options = within(within(door).getByLabelText('Wall')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toContain('Wall 1')
  })

  it('removes a corner, but offers no removal on a triangle', () => {
    renderRoom(rect())
    fireEvent.click(screen.getByRole('button', { name: 'Remove the corner at the start of the right wall' }))
    expect(screen.queryAllByRole('button', { name: /^Remove the corner at the start of / })).toHaveLength(0)
    expect(screen.queryByRole('group', { name: 'Right wall' })).toBeNull()
  })

  it('refuses a wall shorter than 20 cm and says why', () => {
    renderRoom(rect())
    const length = field('Back wall', 'Length')
    fireEvent.change(length, { target: { value: '5' } })
    expect(width().value).toBe('274')
    expect(length.getAttribute('aria-invalid')).toBe('true')
    expect(hintOf(length)).toBe('Walls must be at least 20 cm')
  })

  it('refuses an angle that would cross the walls', () => {
    renderRoom(rect())
    const angle = field('Right wall', 'Corner angle')
    fireEvent.change(angle, { target: { value: '300' } })
    expect(width().value).toBe('274')
    expect(hintOf(angle)).toBe('That would make the walls cross.')
  })

  it('names the corner a door is measured from', () => {
    renderRoom(rect())
    const door = screen.getByRole('group', { name: 'Door 1' })
    expect(within(door).getByLabelText('From the corner with the left wall')).toBeTruthy()
  })

  it('adds furniture onto the floor of an L-shaped room', () => {
    const room = lRoom()
    const { container } = renderRoom({ ...blankLayout(), room, openings: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Double bed' }))
    const body = container.querySelector('.item-body')!
    const n = (name: string): number => Number(body.getAttribute(name))
    const centre = { x: n('x') + n('width') / 2, y: n('y') + n('height') / 2 }
    expect(pointInPolygon(centre, roomPolygon(room))).toBe(true)
  })

  it('keeps axe clean', async () => {
    const { container } = renderRoom({ ...blankLayout(), room: lRoom(), openings: [] })
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(results.violations.map((v) => v.id)).toEqual([])
  })
})
