import { describe, expect, it } from 'vitest'
import { cmToIn, formatLength, inToCm, localizeLengths } from './units'

describe('units', () => {
  it('converts between cm and inches', () => {
    expect(cmToIn(2.54)).toBeCloseTo(1)
    expect(inToCm(27)).toBeCloseTo(68.58)
  })

  it('converts cm figures inside sentences', () => {
    expect(localizeLengths('They overlap by 9 cm, and 98 cm is clear.', 'in')).toBe('They overlap by 3.5″, and 38.6″ is clear.')
    expect(localizeLengths('Opens to 81.8° with 21 cm to spare.', 'cm')).toBe('Opens to 81.8° with 21 cm to spare.')
  })

  it('formats lengths in the chosen unit', () => {
    expect(formatLength(98, 'cm')).toBe('98 cm')
    expect(formatLength(61, 'in', 1)).toBe('24.0″')
    expect(formatLength(81.79, 'cm', 1)).toBe('81.8 cm')
  })
})
