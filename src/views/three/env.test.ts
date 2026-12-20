// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { canUseWebGL, prefersReducedMotion } from './env'

function fakeWindow(matches: boolean): Pick<Window, 'matchMedia'> {
  return { matchMedia: (query: string) => ({ matches: matches && query === '(prefers-reduced-motion: reduce)' }) as MediaQueryList }
}

describe('env', () => {
  it('reports no WebGL in jsdom', () => {
    expect(canUseWebGL()).toBe(false)
  })

  it('reports no WebGL when getting a context throws', () => {
    const doc = { createElement: () => ({ getContext: () => { throw new Error('blocked') } }) } as unknown as Document
    expect(canUseWebGL(doc)).toBe(false)
  })

  it('reports reduced motion from matchMedia', () => {
    expect(prefersReducedMotion(fakeWindow(true))).toBe(true)
    expect(prefersReducedMotion(fakeWindow(false))).toBe(false)
    expect(prefersReducedMotion({} as Pick<Window, 'matchMedia'>)).toBe(false)
  })
})
