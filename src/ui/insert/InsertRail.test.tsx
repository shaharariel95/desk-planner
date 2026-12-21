// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { blankLayout } from '../../domain/model'
import { initialEditorState } from '../../state/reducer'
import { InsertRail } from './InsertRail'

afterEach(cleanup)

function setup(orientation: 'vertical' | 'horizontal' = 'vertical') {
  const dispatch = vi.fn()
  const state = { ...initialEditorState(), layout: { ...blankLayout(), openings: [] } }
  render(<InsertRail state={state} dispatch={dispatch} preferWall={null} orientation={orientation} />)
  const rail = screen.getByRole('toolbar', { name: 'Insert' })
  const buttons = within(rail).getAllByRole('button', { expanded: false })
  return { dispatch, rail, buttons }
}

describe('InsertRail', () => {
  it('holds the five menus in order, one of them in the tab order', () => {
    const { rail, buttons } = setup()
    expect(rail.getAttribute('aria-orientation')).toBe('vertical')
    expect(buttons.map((b) => b.textContent)).toEqual(['Furniture', 'Doors and windows', 'Power and pipes', 'On the wall', 'Desk'])
    expect(buttons.map((b) => b.tabIndex)).toEqual([0, -1, -1, -1, -1])
  })

  it('moves down the rail with ArrowDown and End, and opens toward the flyout with ArrowRight', () => {
    const { buttons } = setup()
    buttons[0]!.focus()
    fireEvent.keyDown(buttons[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(buttons[1])
    expect(buttons[1]!.tabIndex).toBe(0)
    fireEvent.keyDown(buttons[1]!, { key: 'End' })
    expect(document.activeElement).toBe(buttons[4])
    fireEvent.keyDown(buttons[4]!, { key: 'ArrowRight' })
    expect(screen.getByRole('menu')).toBeTruthy()
    expect(document.activeElement?.getAttribute('role')).toBe('menuitem')
  })

  it('moves sideways when horizontal, and opens with ArrowDown', () => {
    const { buttons } = setup('horizontal')
    buttons[0]!.focus()
    fireEvent.keyDown(buttons[0]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[1])
    fireEvent.keyDown(buttons[1]!, { key: 'ArrowDown' })
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('keeps one menu open at a time', () => {
    const { buttons } = setup()
    fireEvent.click(buttons[0]!)
    fireEvent.click(buttons[4]!)
    expect(screen.getAllByRole('menu')).toHaveLength(1)
    expect(buttons[0]!.getAttribute('aria-expanded')).toBe('false')
    expect(buttons[4]!.getAttribute('aria-expanded')).toBe('true')
  })

  it('dispatches the insert and announces it', () => {
    const { buttons, dispatch } = setup()
    fireEvent.click(buttons[1]!)
    fireEvent.click(screen.getByRole('menuitem', { name: /^Door/ }))
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'addOpening' }))
    expect(document.querySelector('.insert-rail [aria-live="polite"]')?.textContent).toBe('Added Door on the back wall, 20 cm from the corner with the left wall.')
  })

  it('announces a second identical insert again', () => {
    const { buttons } = setup()
    const live = document.querySelector('.insert-rail [aria-live="polite"]')!
    const insertDoor = () => {
      fireEvent.click(buttons[1]!)
      fireEvent.click(screen.getByRole('menuitem', { name: /^Door/ }))
    }
    insertDoor()
    const first = live.firstChild
    const changes: MutationRecord[] = []
    const observer = new MutationObserver((records) => changes.push(...records))
    observer.observe(live, { childList: true, subtree: true, characterData: true })
    insertDoor()
    observer.takeRecords().forEach((r) => changes.push(r))
    observer.disconnect()
    expect(changes.length).toBeGreaterThan(0)
    expect(live.firstChild).not.toBe(first)
    expect(live.textContent).toBe('Added Door on the back wall, 20 cm from the corner with the left wall.')
  })
})
