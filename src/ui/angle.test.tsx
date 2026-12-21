// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

function addBed() {
  const view = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Double bed' }))
  const bed = (): HTMLElement => screen.getByRole('button', { name: /^Double bed, / })
  return { view, bed, angle: screen.getByLabelText('Angle') as HTMLInputElement }
}

function centreOf(item: HTMLElement): { x: number; y: number } {
  const body = item.querySelector('.item-body')!
  const n = (name: string): number => Number(body.getAttribute(name))
  return { x: n('x') + n('width') / 2, y: n('y') + n('height') / 2 }
}

describe('the angle field', () => {
  it('sets the angle from the field', () => {
    const { bed, angle } = addBed()
    const before = centreOf(bed())
    fireEvent.change(angle, { target: { value: '32' } })
    expect(bed().getAttribute('aria-label')).toContain('turned 32°')
    expect(centreOf(bed()).x).toBeCloseTo(before.x, 6)
    expect(centreOf(bed()).y).toBeCloseTo(before.y, 6)
  })

  it('ignores a decimal, empty or out-of-range angle', () => {
    const { bed, angle } = addBed()
    const label = bed().getAttribute('aria-label')
    for (const value of ['12.5', '']) {
      fireEvent.change(angle, { target: { value } })
      expect(bed().getAttribute('aria-label')).toBe(label)
      expect(angle.getAttribute('aria-invalid')).toBe('true')
      expect(document.getElementById(angle.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Whole degrees, 0 to 359')
    }
    fireEvent.change(angle, { target: { value: '400' } })
    expect(bed().getAttribute('aria-label')).toContain('turned 40°')
    expect(angle.getAttribute('aria-describedby')).toBeNull()
    fireEvent.change(angle, { target: { value: '-15' } })
    expect(bed().getAttribute('aria-label')).toContain('turned 345°')
  })

  it('lets the field be emptied to type a new angle, and shows the stored angle again on leaving it', () => {
    const { bed, angle } = addBed()
    fireEvent.change(angle, { target: { value: '3' } })
    fireEvent.change(angle, { target: { value: '' } })
    expect(angle.value).toBe('')
    fireEvent.change(angle, { target: { value: '12.5' } })
    expect(angle.value).toBe('12.5')
    fireEvent.blur(angle)
    expect(angle.value).toBe('3')
    expect(angle.getAttribute('aria-invalid')).toBeNull()
    fireEvent.change(angle, { target: { value: '' } })
    fireEvent.change(angle, { target: { value: '45' } })
    expect(bed().getAttribute('aria-label')).toContain('turned 45°')
  })

  it('keeps one typed angle as one undo step', () => {
    const { bed, angle } = addBed()
    const label = bed().getAttribute('aria-label')
    fireEvent.focus(angle)
    fireEvent.change(angle, { target: { value: '3' } })
    fireEvent.change(angle, { target: { value: '32' } })
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(bed().getAttribute('aria-label')).toBe(label)
  })

  it('has a labelled angle field beside the rotate button, with no axe violations', async () => {
    const { view } = addBed()
    expect(screen.getByRole('button', { name: 'Rotate 90°' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Add workstation' }))
    expect(screen.getByLabelText('Angle')).toBeTruthy()
    const result = await axe.run(view.container, { rules: { 'color-contrast': { enabled: false } } })
    expect(result.violations.map((v) => v.id)).toEqual([])
  })

  it('turns a workstation from its field', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Add workstation' }))
    fireEvent.change(screen.getByLabelText('Angle'), { target: { value: '20' } })
    expect(screen.getByRole('button', { name: /^Workstation.*turned 20°/ })).toBeTruthy()
  })
})
