import { describe, expect, it } from 'vitest'
import { PRINT_PLAN_MARGIN } from '../margins'
import { elevationDrawingCm, mmFor, planDrawingCm, PRINTABLE_MM, printScale } from './printScale'

describe('printScale', () => {
  it('prints a 300 by 300 room plan at 1:20', () => {
    const drawing = planDrawingCm({ width: 300, depth: 300 })
    expect(drawing).toEqual({ width: 300 + 2 * PRINT_PLAN_MARGIN, height: 300 + 2 * PRINT_PLAN_MARGIN })
    expect(printScale(drawing)).toEqual({ scale: 20, toScale: true })
  })

  it('prints a slightly bigger room at 1:25', () => {
    expect(printScale(planDrawingCm({ width: 360, depth: 300 }))).toEqual({ scale: 25, toScale: true })
  })

  it('falls back to 1:50 for a 600 by 450 room', () => {
    expect(printScale(planDrawingCm({ width: 600, depth: 450 }))).toEqual({ scale: 50, toScale: true })
  })

  it('fits a 1200 by 900 room to the page, not to scale', () => {
    const drawing = planDrawingCm({ width: 1200, depth: 900 })
    const result = printScale(drawing)
    expect(result).toEqual({ scale: 70, toScale: false })
    expect(mmFor(drawing.width, result.scale)).toBeLessThanOrEqual(PRINTABLE_MM.width)
  })

  it('draws the 1 m scale bar 50 mm long at 1:20', () => {
    expect(mmFor(100, 20)).toBe(50)
    expect(mmFor(100, 50)).toBe(20)
  })

  it('sizes an elevation drawing from its wall and margins', () => {
    expect(elevationDrawingCm(300, 250)).toEqual({ width: 351, height: 301 })
  })
})
