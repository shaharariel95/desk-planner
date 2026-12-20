// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { blankLayout } from '../../domain/model'
import { formatLength, type Units } from '../../domain/units'
import { initialEditorState } from '../../state/reducer'
import { INSERT_GROUPS, type InsertGroup } from './catalogue'
import { InsertMenu } from './InsertMenu'

afterEach(cleanup)

const doors = INSERT_GROUPS.find((g) => g.id === 'openings')!
const desk = INSERT_GROUPS.find((g) => g.id === 'desk')!

function Harness({ group, units = 'cm', onInsert }: { group: InsertGroup; units?: Units; onInsert: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const state = { ...initialEditorState(), layout: { ...blankLayout(), openings: [] }, units }
  return (
    <div>
      <InsertMenu group={group} ctx={{ state, preferWall: null }} icon={<svg />} open={open} onOpenChange={setOpen} onInsert={onInsert} tabIndex={0} buttonRef={ref} />
      <p>Outside</p>
    </div>
  )
}

function setup(group: InsertGroup = doors, units: Units = 'cm') {
  const onInsert = vi.fn()
  render(<Harness group={group} units={units} onInsert={onInsert} />)
  return { onInsert, button: screen.getByRole('button', { name: group.label }) }
}

describe('InsertMenu', () => {
  it('is a closed menu button named by its group', () => {
    const { button } = setup()
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('opens on Enter at the first entry, and on ArrowUp at the last', () => {
    const { button } = setup()
    fireEvent.keyDown(button, { key: 'Enter' })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toContain('Door')
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    fireEvent.keyDown(button, { key: 'ArrowUp' })
    expect(document.activeElement?.textContent).toContain('Window')
  })

  it('wraps from the last entry to the first', () => {
    const { button } = setup()
    fireEvent.keyDown(button, { key: 'ArrowUp' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement?.textContent).toMatch(/^Door/)
  })

  it('inserts on Enter, closes, and gives focus back to the button', () => {
    const { button, onInsert } = setup()
    fireEvent.keyDown(button, { key: 'Enter' })
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    expect(onInsert).toHaveBeenCalledTimes(1)
    expect(onInsert.mock.calls[0]![0]).toMatchObject({ ok: true, action: { type: 'addOpening' } })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('closes on Escape with focus back on the button', () => {
    const { button } = setup()
    fireEvent.keyDown(button, { key: 'Enter' })
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('keeps an entry it cannot insert, saying why, and does nothing on Enter', () => {
    const { button, onInsert } = setup(desk)
    fireEvent.keyDown(button, { key: 'Enter' })
    const monitor = screen.getByRole('menuitem', { name: /Monitor/ })
    expect(monitor.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(monitor.getAttribute('aria-describedby')!)?.textContent).toBe('Add a workstation first.')
    fireEvent.keyDown(monitor, { key: 'Enter' })
    expect(onInsert).not.toHaveBeenCalled()
  })

  it('shows each size in the chosen units', () => {
    setup(doors, 'cm')
    fireEvent.click(screen.getByRole('button', { name: doors.label }))
    expect(screen.getByRole('menuitem', { name: /^Door/ }).textContent).toContain('80 × 200 cm')
    cleanup()
    setup(doors, 'in')
    fireEvent.click(screen.getByRole('button', { name: doors.label }))
    expect(screen.getByRole('menuitem', { name: /^Door/ }).textContent).toContain(`${formatLength(80, 'in')} × ${formatLength(200, 'in')}`)
  })

  it('closes on a press outside', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: doors.label }))
    fireEvent.pointerDown(screen.getByText('Outside'))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('has no axe violations while open', async () => {
    const { button } = setup(desk)
    fireEvent.keyDown(button, { key: 'Enter' })
    const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
    expect(result.violations.map((v) => v.id)).toEqual([])
  })
})
