// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { loadElevation } from '../views/elevation/loadElevation'

function phone(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  )
}

async function violations(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)
}

beforeAll(() => loadElevation())

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('on a phone', () => {
  it('folds the panel into a bottom sheet that opens and closes', async () => {
    phone(true)
    const { container } = render(<App />)
    const toggle = screen.getByRole('button', { name: 'Show panel' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    const body = document.getElementById(toggle.getAttribute('aria-controls')!)!
    expect(body.hidden).toBe(true)
    expect(screen.getByText(/^\d+ failing, \d+ warnings?, \d+ passing$/, { selector: '.sheet-summary' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Hide panel' }).getAttribute('aria-expanded')).toBe('true')
    expect(body.hidden).toBe(false)
    expect(await violations(container)).toEqual([])
  })

  it('keeps Undo, Redo and Share in the toolbar and puts the rest under More', async () => {
    phone(true)
    const { container } = render(<App />)
    const toolbar = screen.getByRole('group', { name: 'Plan actions' })
    for (const name of ['Undo', 'Redo', 'Share']) {
      expect(within(toolbar).getByRole('button', { name })).toBeTruthy()
    }
    expect(within(toolbar).queryByRole('button', { name: 'Print' })).toBeNull()
    const more = within(toolbar).getByRole('button', { name: 'More' })
    expect(more.getAttribute('aria-haspopup')).toBe('true')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('true')
    for (const name of ['New plan', 'Save file', 'Export SVG', 'Export PNG', 'Print', 'Use with AI']) {
      expect(within(toolbar).getByRole('button', { name })).toBeTruthy()
    }
    expect(within(toolbar).getByLabelText('Open file')).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.keyDown(within(toolbar).getByRole('button', { name: 'Print' }), { key: 'Escape' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(more)
  })

  it('copies the room and its checks for an AI in one tap', async () => {
    phone(true)
    const writeText = vi.fn(async (_text: string) => {})
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy for AI' }))
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy()
    expect(writeText.mock.calls[0]?.[0]).toMatch(/room spec[^]*Checks: \d+ failing/)
  })

  it('opens the dialog with the text when the browser refuses the clipboard', async () => {
    phone(true)
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText: () => Promise.reject(new Error('no')) } }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy for AI' }))
    expect(await screen.findByRole('heading', { name: 'Use with AI' })).toBeTruthy()
  })

  it('returns focus to More after a menu item is used', () => {
    phone(true)
    vi.stubGlobal('print', vi.fn())
    render(<App />)
    const more = screen.getByRole('button', { name: 'More' })
    fireEvent.click(more)
    fireEvent.click(screen.getByRole('button', { name: 'Print' }))
    expect(window.print).toHaveBeenCalled()
    expect(more.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(more)
  })

  it('keeps the wide layout on larger screens', () => {
    phone(false)
    render(<App />)
    expect(screen.queryByRole('button', { name: 'Show panel' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Print' })).toBeTruthy()
  })

  it('groups the toolbar on larger screens', () => {
    phone(false)
    render(<App />)
    const toolbar = screen.getByRole('group', { name: 'Plan actions' })
    expect(within(toolbar).getAllByRole('button')[0]!.textContent).toBe('New plan')
    const history = within(toolbar).getByRole('group', { name: 'History' })
    expect(within(history).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Undo', 'Redo'])
    const file = within(toolbar).getByRole('group', { name: 'File' })
    expect(within(file).getAllByRole('button').map((b) => b.textContent)).toEqual(['Save file', 'Export SVG', 'Export PNG', 'Print'])
    expect(within(file).getByLabelText('Open file')).toBeTruthy()
    expect(within(toolbar).getByRole('button', { name: 'Share' }).classList.contains('primary')).toBe(true)
    expect(within(toolbar).getByRole('button', { name: 'Use with AI' }).nextElementSibling?.textContent).toBe('Share')
  })

  it('keeps the history pair and Share outside More on phones', () => {
    phone(true)
    render(<App />)
    const toolbar = screen.getByRole('group', { name: 'Plan actions' })
    expect(within(toolbar).getByRole('group', { name: 'History' })).toBeTruthy()
    expect(within(toolbar).getByRole('button', { name: 'Share' })).toBeTruthy()
    expect(within(toolbar).queryByRole('group', { name: 'File' })).toBeNull()
  })
})
