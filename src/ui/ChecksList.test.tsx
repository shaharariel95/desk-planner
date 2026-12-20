// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { runChecks } from '../domain/checks/runChecks'
import { presetById } from '../domain/presets/presets'
import { resolveScene } from '../domain/scene/resolveScene'
import { ChecksList } from './ChecksList'

afterEach(cleanup)

const checks = runChecks(resolveScene(presetById('small-office-after').layout()))
const passing = checks.filter((c) => c.status === 'pass').length

describe('ChecksList', () => {
  it('shows failures and warnings, and folds the passing checks', () => {
    render(<ChecksList checks={checks} units="cm" />)
    expect(screen.getAllByText('Warning:').length).toBe(checks.filter((c) => c.status === 'warn').length)
    expect(screen.queryByText('Pass:')).toBeNull()
    const show = screen.getByRole('button', { name: `Show ${passing} passing checks` })
    expect(show.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(show)
    expect(screen.getAllByText('Pass:').length).toBe(passing)
    const hide = screen.getByRole('button', { name: 'Hide passing checks' })
    expect(hide.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(hide.getAttribute('aria-controls')!)).not.toBeNull()
  })

  it('has no fold button when nothing passes, and no empty list when everything passes', () => {
    const failing = checks.map((c) => ({ ...c, status: 'fail' as const }))
    const { container, rerender } = render(<ChecksList checks={failing} units="cm" />)
    expect(screen.queryByRole('button', { name: /passing/ })).toBeNull()
    rerender(<ChecksList checks={checks.map((c) => ({ ...c, status: 'pass' as const }))} units="cm" />)
    expect(container.querySelectorAll('ul:empty').length).toBe(0)
    expect(screen.getByRole('button', { name: `Show ${checks.length} passing checks` })).toBeTruthy()
  })

  it('keeps focus in the checks when the fold button goes, and folds again when passes return', () => {
    const { rerender } = render(<ChecksList checks={checks} units="cm" />)
    const show = screen.getByRole('button', { name: `Show ${passing} passing checks` })
    show.focus()
    fireEvent.click(show)
    rerender(<ChecksList checks={checks.map((c) => ({ ...c, status: 'fail' as const }))} units="cm" />)
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Fit checks' }))
    rerender(<ChecksList checks={checks} units="cm" />)
    expect(screen.getByRole('button', { name: `Show ${passing} passing checks` }).getAttribute('aria-expanded')).toBe('false')
  })

  it('says "check" when only one check passes', () => {
    const first = checks.find((c) => c.status === 'pass')!
    render(<ChecksList checks={checks.map((c) => (c === first || c.status !== 'pass' ? c : { ...c, status: 'fail' as const }))} units="cm" />)
    expect(screen.getByRole('button', { name: 'Show 1 passing check' })).toBeTruthy()
  })

  it('shows a check that starts failing while passes are folded, and announces it', () => {
    const { rerender } = render(<ChecksList checks={checks} units="cm" />)
    const first = checks.find((c) => c.status === 'pass')!
    rerender(<ChecksList checks={checks.map((c) => (c === first ? { ...c, status: 'fail' as const } : c))} units="cm" />)
    expect(screen.getAllByText('Fail:').length).toBe(1)
    expect(document.querySelector('[aria-live]')!.textContent).toBe(`Fail: ${first.title}.`)
  })
})
