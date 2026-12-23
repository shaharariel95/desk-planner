// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { loadElevation, useElevationModule } from './loadElevation'

afterEach(cleanup)

function Probe() {
  const m = useElevationModule()
  return <p>{m ? 'loaded' : 'waiting'}</p>
}

describe('loadElevation', () => {
  it('leaves the module unloaded until asked, then gives every user the same module', async () => {
    render(<Probe />)
    expect(screen.getByText('waiting')).toBeTruthy()
    const first = loadElevation()
    expect(loadElevation()).toBe(first)
    await act(() => first)
    expect(screen.getByText('loaded')).toBeTruthy()
    expect((await first).ElevationDrawing).toBeTypeOf('function')
  })
})
