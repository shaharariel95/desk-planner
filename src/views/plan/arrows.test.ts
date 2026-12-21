import { describe, expect, it } from 'vitest'
import { arrowAlong } from './arrows'

describe('arrowAlong', () => {
  it('reads an arrow key as a step along an axis', () => {
    expect(arrowAlong('ArrowRight', { x: 1, y: 0 })).toBe(1)
    expect(arrowAlong('ArrowLeft', { x: 1, y: 0 })).toBe(-1)
    expect(arrowAlong('ArrowRight', { x: -1, y: 0 })).toBe(-1)
    expect(arrowAlong('ArrowDown', { x: 0, y: 1 })).toBe(1)
  })

  it('ignores an arrow across the axis, and other keys', () => {
    expect(arrowAlong('ArrowUp', { x: 1, y: 0 })).toBe(0)
    expect(arrowAlong('Enter', { x: 1, y: 0 })).toBe(0)
  })

  it('takes both arrows that lean along a slanted axis', () => {
    const slant = { x: Math.SQRT1_2, y: Math.SQRT1_2 }
    expect(arrowAlong('ArrowDown', slant)).toBe(1)
    expect(arrowAlong('ArrowRight', slant)).toBe(1)
    expect(arrowAlong('ArrowLeft', slant)).toBe(-1)
  })
})
