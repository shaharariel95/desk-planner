// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../state/persistence'
import { ErrorBoundary } from '../views/three/ErrorBoundary'
import { CrashFallback } from './CrashFallback'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Broken(): never {
  throw new Error('Array buffer allocation failed')
}

describe('CrashFallback', () => {
  it('replaces a crashed app with a plain message and a way to start over', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem(STORAGE_KEY, 'a plan that crashes')
    const reload = vi.fn()
    render(
      <ErrorBoundary fallback={<CrashFallback reload={reload} />}>
        <Broken />
      </ErrorBoundary>,
    )
    expect(screen.getByText("This plan couldn't be drawn.", { exact: false })).toBeTruthy()
    expect(screen.queryByText(/Array buffer/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Start a blank room' }))
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(reload).toHaveBeenCalledOnce()
  })
})
