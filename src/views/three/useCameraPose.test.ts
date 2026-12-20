// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { demoAfterWs } from '../../domain/checks/testLayouts'
import { resolveScene } from '../../domain/scene/resolveScene'
import type { CameraPreset } from './cameras'
import { useCameraPose } from './useCameraPose'

describe('useCameraPose', () => {
  it('keeps the camera where it is when the layout changes', () => {
    const { result, rerender } = renderHook(({ scene, preset, request }) => useCameraPose(scene, preset, request), {
      initialProps: { scene: resolveScene(demoAfterWs()), preset: 'isometric' as CameraPreset, request: 0 },
    })
    const first = result.current
    rerender({ scene: resolveScene(demoAfterWs()), preset: 'isometric', request: 0 })
    expect(result.current).toBe(first)
  })

  it('moves the camera when a preset is picked, even the same one again', () => {
    const scene = resolveScene(demoAfterWs())
    const { result, rerender } = renderHook(({ preset, request }) => useCameraPose(scene, preset, request), {
      initialProps: { preset: 'isometric' as CameraPreset, request: 0 },
    })
    const first = result.current
    rerender({ preset: 'chair', request: 1 })
    expect(result.current?.lookAround).toBe(true)
    const chair = result.current
    rerender({ preset: 'chair', request: 2 })
    expect(result.current).not.toBe(chair)
    expect(result.current).not.toBe(first)
  })
})
