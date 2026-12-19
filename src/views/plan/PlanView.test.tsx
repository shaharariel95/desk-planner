// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import App from '../../App'

beforeAll(() => {
  Element.prototype.setPointerCapture = () => {}
  SVGSVGElement.prototype.getScreenCTM = () => null
})

afterEach(cleanup)

describe('plan pointer interaction', () => {
  it('does not move an item that is clicked without dragging', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Drawer unit' }))
    const item = (): HTMLElement => screen.getByRole('button', { name: /^Drawer unit, 40 by 50 cm/ })
    fireEvent.keyDown(item(), { key: 'ArrowRight' })
    const before = item().getAttribute('aria-label')
    expect(before).toMatch(/at 131,/)
    fireEvent.pointerDown(item(), { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerUp(item(), { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    expect(item().getAttribute('aria-label')).toBe(before)
  })
})
