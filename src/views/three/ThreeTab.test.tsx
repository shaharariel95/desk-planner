// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { demoAfterWs } from '../../domain/checks/testLayouts'
import { blankLayout } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { ErrorBoundary } from './ErrorBoundary'
import { CameraPresets, ThreeTab } from './ThreeTab'

afterEach(cleanup)

function Boom(): never {
  throw new Error('secret stack detail')
}

describe('ThreeTab', () => {
  it('explains that 3D needs WebGL when it is missing', () => {
    render(<ThreeTab scene={resolveScene(blankLayout())} checks={[]} units="cm" description="" />)
    expect(screen.getByText(/The 3D view needs WebGL/)).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Camera' })).toBeNull()
  })
})

describe('CameraPresets', () => {
  it('hides the chair camera without a chair, and says why', () => {
    render(<CameraPresets scene={resolveScene(blankLayout())} preset="isometric" onPreset={() => {}} />)
    expect(screen.queryByRole('button', { name: 'From the chair' })).toBeNull()
    expect(screen.getByText('Add a workstation with a chair to see the view from the chair.')).toBeTruthy()
  })

  it('offers the chair camera for the demo after and marks the chosen preset', () => {
    const onPreset = vi.fn()
    render(<CameraPresets scene={resolveScene(demoAfterWs())} preset="top" onPreset={onPreset} />)
    expect(screen.getByRole('button', { name: 'Top' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'From the chair' }))
    expect(onPreset).toHaveBeenCalledWith('chair')
  })
})

describe('ErrorBoundary', () => {
  it('shows the fallback, not the error text, when a child throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorBoundary fallback={<p>The 3D view couldn&apos;t start.</p>}>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByText("The 3D view couldn't start.")).toBeTruthy()
    expect(screen.queryByText(/secret stack detail/)).toBeNull()
    vi.restoreAllMocks()
  })
})
