// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadElevation } from './views/elevation/loadElevation'
import { demoAfterWs } from './domain/checks/testLayouts'
import { AUTOSAVE_MS, STORAGE_KEY } from './state/persistence'
import { initialEditorState } from './state/reducer'

beforeAll(() => loadElevation())

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.setItem(STORAGE_KEY, 'my own plan')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
})

describe('first visit', () => {
  function finishSetup() {
    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '320' } })
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Make my plan' }))
  }

  it('shows the setup instead of the workspace, and finishing it is one undo step', () => {
    render(<App firstVisit />)
    expect(screen.getByRole('heading', { name: 'Your room' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    finishSetup()
    expect(screen.getByText('My room, plan view')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Desk Planner' }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByText('Blank room, plan view')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Your room' })).toBeNull()
  })

  it('opens the demo in compare mode', () => {
    render(<App firstVisit />)
    fireEvent.click(screen.getByRole('button', { name: 'Try the demo instead' }))
    expect(screen.getByText('Small office, after, plan view')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Small office, before' })).toBeTruthy()
  })

  it('stores a plan after skipping, so the next visit is not a first visit', () => {
    localStorage.clear()
    render(<App firstVisit />)
    fireEvent.click(screen.getByRole('button', { name: 'Skip setup' }))
    expect(screen.getByText('Blank room, plan view')).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(AUTOSAVE_MS + 10)
    })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).layout.name).toBe('Blank room')
  })

  it('does not show the setup to a returning visitor, but New plan can open it', () => {
    render(<App />)
    expect(screen.queryByRole('heading', { name: 'Your room' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'New plan' }))
    fireEvent.click(screen.getByRole('button', { name: /^Set up step by step/ }))
    finishSetup()
    expect(screen.getByText('My room, plan view')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByText('Blank room, plan view')).toBeTruthy()
  })

  it('moves focus to the page heading after a preset is chosen', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'New plan' }))
    fireEvent.click(screen.getByRole('button', { name: /^Bedroom office/ }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Desk Planner' }))
  })
})

describe('autosave', () => {
  it('keeps the saved plan while a shared plan is unchanged, then saves after an edit', () => {
    render(<App initial={{ ...initialEditorState(), layout: demoAfterWs() }} holdAutosave />)
    act(() => {
      vi.advanceTimersByTime(AUTOSAVE_MS * 3)
    })
    expect(localStorage.getItem(STORAGE_KEY)).toBe('my own plan')
    fireEvent.click(screen.getByRole('button', { name: 'Plant' }))
    act(() => {
      vi.advanceTimersByTime(AUTOSAVE_MS + 10)
    })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).layout.items).toHaveLength(demoAfterWs().items.length + 1)
  })

  it('saves straight away when nothing needs protecting', () => {
    render(<App />)
    act(() => {
      vi.advanceTimersByTime(AUTOSAVE_MS + 10)
    })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).layout.name).toBe('Blank room')
  })
})

describe('drawing sheet', () => {
  it('puts the drawing and its title block on one sheet, with the hint below it', () => {
    render(<App />)
    const paper = screen.getByRole('tabpanel').closest('.paper')
    expect(paper).not.toBeNull()
    expect(paper!.contains(screen.getByLabelText('Drawing details'))).toBe(true)
    const hint = screen.getByText(/Drag furniture on the plan/)
    expect(hint.closest('header')).toBeNull()
  })

  it('inserts furniture from the rail, selected, and one undo takes it out', () => {
    render(<App />)
    const selectedBeds = (): number => screen.queryAllByRole('button', { name: 'Single bed', pressed: true }).length
    fireEvent.click(screen.getByRole('button', { name: 'Furniture' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Single bed/ }))
    expect(selectedBeds()).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(selectedBeds()).toBe(0)
  })

  it('inserts a door from the rail, and one undo takes it out', () => {
    render(<App />)
    const doors = (): number => screen.queryAllByRole('group', { name: /^Door \d+$/ }).length
    const before = doors()
    fireEvent.click(screen.getByRole('button', { name: 'Doors and windows' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Door/ }))
    expect(doors()).toBe(before + 1)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(doors()).toBe(before)
  })

  it('puts a socket on the wall the elevation shows', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Wall elevations' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Right wall' }))
    fireEvent.click(screen.getByRole('button', { name: 'Power and pipes' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Socket/ }))
    const sockets = screen.getAllByRole('group', { name: /^Socket \d+$/ })
    expect((within(sockets.at(-1)!).getByLabelText('Wall') as HTMLSelectElement).value).toBe('right')
  })

  it('falls back to the first wall when the elevation’s wall is removed', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Wall elevations' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Right wall' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove the corner at the start of the right wall' }))
    expect(screen.queryByRole('radio', { name: 'Right wall' })).toBeNull()
    expect((screen.getByRole('radio', { name: 'Back wall' }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getByRole('img', { name: /^Back wall elevation, / })).toBeTruthy()
  })
})
