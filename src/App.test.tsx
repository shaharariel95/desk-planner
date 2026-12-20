// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { demoAfterWs } from './domain/checks/testLayouts'
import { AUTOSAVE_MS, STORAGE_KEY } from './state/persistence'
import { initialEditorState } from './state/reducer'

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.setItem(STORAGE_KEY, 'my own plan')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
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
