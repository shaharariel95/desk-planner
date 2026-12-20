// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_ANSWERS } from '../domain/presets/onboarding'
import { Onboarding } from './Onboarding'

afterEach(cleanup)

const STEPS = ['Your room', 'Doors and windows', 'Your desk', 'Monitors', 'Computers']

function setup() {
  const props = { units: 'cm' as const, onUnits: vi.fn(), onFinish: vi.fn(), onDemo: vi.fn(), onSkip: vi.fn() }
  render(<Onboarding {...props} />)
  return props
}

function next() {
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
}

describe('Onboarding', () => {
  it('walks the five steps in order, focusing each heading', () => {
    setup()
    STEPS.forEach((title, i) => {
      const heading = screen.getByRole('heading', { level: 2, name: title })
      expect(screen.getByText(`Step ${i + 1} of 5`)).toBeTruthy()
      if (i > 0) {
        expect(document.activeElement).toBe(heading)
      }
      if (i < STEPS.length - 1) {
        next()
      }
    })
    expect(screen.getByRole('button', { name: 'Make my plan' })).toBeTruthy()
  })

  it('collects the answers and hands them over on the last step', () => {
    const { onFinish } = setup()
    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '320' } })
    next()
    fireEvent.click(screen.getByLabelText('There is a window'))
    next()
    fireEvent.change(screen.getByLabelText('Your height'), { target: { value: '190' } })
    next()
    fireEvent.change(screen.getByLabelText('Monitor to add'), { target: { value: 'dell-u2724d' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add monitor' }))
    next()
    fireEvent.change(screen.getByLabelText('Computer to add'), { target: { value: 'laptop' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add computer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Make my plan' }))
    const answers = onFinish.mock.calls[0]![0]
    expect(answers.room).toEqual({ width: 320, depth: 300, height: 250 })
    expect(answers.door).toMatchObject({ width: 80, swing: 'in' })
    expect(answers.window).toMatchObject({ width: 100 })
    expect(answers.desk).toEqual({ width: 140, depth: 70, height: 74 })
    expect(answers.stature).toBe(190)
    expect(answers.monitors).toEqual(['dell-u2724d'])
    expect(answers.computers).toEqual([{ kind: 'laptop' }])
  })

  it('leaves a skipped step empty and keeps answers when going back', () => {
    const { onFinish } = setup()
    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '320' } })
    next()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect((screen.getByLabelText('Width') as HTMLInputElement).value).toBe('320')
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Skip this step' }))
    }
    expect(screen.getByText('You skipped the desk, so computers have nowhere to go. Go back to add a desk, or carry on.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Make my plan' }))
    expect(onFinish).toHaveBeenCalledWith(EMPTY_ANSWERS)
  })

  it('offers the demo, skipping the setup and the units', () => {
    const { onDemo, onSkip, onUnits } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Try the demo instead' }))
    fireEvent.click(screen.getByRole('button', { name: 'Skip setup' }))
    fireEvent.change(screen.getByLabelText('Units'), { target: { value: 'in' } })
    expect(onDemo).toHaveBeenCalledOnce()
    expect(onSkip).toHaveBeenCalledOnce()
    expect(onUnits).toHaveBeenCalledWith('in')
  })
})
