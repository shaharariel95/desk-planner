import { describe, expect, it } from 'vitest'
import { cmToIn, formatLength, inToCm } from './units'

describe('units', () => {
  it('converts between cm and inches', () => {
    expect(cmToIn(2.54)).toBeCloseTo(1)
    expect(inToCm(27)).toBeCloseTo(68.58)
  })

  it('formats lengths in the chosen unit', () => {
    expect(formatLength(98, 'cm')).toBe('98 cm')
    expect(formatLength(61, 'in', 1)).toBe('24.0″')
    expect(formatLength(81.79, 'cm', 1)).toBe('81.8 cm')
  })
})
