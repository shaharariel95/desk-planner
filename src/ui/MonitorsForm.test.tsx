// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function deskWith(monitors: number) {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Add workstation' }))
  for (let i = 0; i < monitors; i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Add monitor' }))
  }
}

const monitor = (n: number) => within(screen.getByRole('group', { name: `Monitor ${n}` }))
const angle = (n: number) => monitor(n).getByLabelText('Turned towards you') as HTMLInputElement

describe('turning a monitor', () => {
  it('faces the second monitor to you with one button, undoably', () => {
    deskWith(2)
    expect(angle(2).value).toBe('0')
    fireEvent.click(monitor(2).getByRole('button', { name: 'Face me' }))
    expect(Number(angle(2).value)).toBeGreaterThan(20)
    expect(angle(1).value).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(angle(2).value).toBe('0')
  })

  it('takes a typed angle and keeps it between 0 and 60 whole degrees', () => {
    deskWith(2)
    for (const [typed, kept] of [['35', '35'], ['75', '60'], ['-5', '0'], ['12.6', '13'], ['', '0']]) {
      fireEvent.change(angle(2), { target: { value: typed } })
      expect(angle(2).value).toBe(kept)
    }
  })

  it('offers no turn for a monitor straight in front of you', () => {
    deskWith(1)
    expect(monitor(1).queryByLabelText('Turned towards you')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add monitor' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add monitor' }))
    expect(monitor(2).queryByRole('button', { name: 'Face me' })).toBeNull()
    expect(monitor(2).getByText('This one is straight in front of you.')).toBeTruthy()
    expect(monitor(3).getByRole('button', { name: 'Face me' })).toBeTruthy()
  })
})
