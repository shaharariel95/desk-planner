// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

it('colours the floor on the plan, and Clear puts the usual one back', () => {
  const { container } = render(<App />)
  const floor = () => container.querySelector<SVGElement>('.plan .floor')!.style.getPropertyValue('--tint')
  expect(floor()).toBe('')
  fireEvent.change(screen.getByLabelText('Floor colour'), { target: { value: '#000000' } })
  expect(floor()).toBe('#a3a3a3')
  fireEvent.click(screen.getByRole('button', { name: 'Clear: Floor colour' }))
  expect(floor()).toBe('')
  expect(screen.queryByRole('button', { name: 'Clear: Floor colour' })).toBeNull()
})
