// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

async function violations(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)
}

describe('accessibility', () => {
  it('has no axe violations on first load', async () => {
    const { container } = render(<App />)
    expect(await violations(container)).toEqual([])
  })

  it('has no axe violations with furniture and a selection', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Double bed' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add window' }))
    expect(await violations(container)).toEqual([])
  })

  it('adds, edits and removes a wall feature with no axe violations', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Add wall feature' }))
    const group = screen.getByRole('group', { name: 'Socket 1' })
    fireEvent.change(within(group).getByLabelText('Kind'), { target: { value: 'radiator' } })
    expect(screen.getByRole('group', { name: 'Radiator 1' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Remove radiator 1' }))
    expect(screen.queryByRole('group', { name: 'Radiator 1' })).toBeNull()
  })

  it('gives every form control an accessible name', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Wardrobe' }))
    for (const control of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input, select, button')) {
      expect(control.getAttribute('aria-label') ?? control.labels?.[0]?.textContent ?? control.textContent).toBeTruthy()
    }
  })

  it('states check status in words', () => {
    render(<App />)
    const checks = screen.getByRole('region', { name: 'Fit checks' })
    expect(within(checks).getAllByText(/^(Pass|Warning|Fail):$/).length).toBeGreaterThan(0)
  })

  it('describes the plan drawing as text', () => {
    render(<App />)
    const plan = screen.getByRole('group', { name: /Plan view of the room, 300 by 300 cm/ })
    expect(plan.querySelector('desc')?.textContent).toContain('Room: 300 by 300 cm')
  })
})
