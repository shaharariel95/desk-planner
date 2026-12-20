import { describe, expect, it } from 'vitest'
import { cosDeg, nextAngle, normaliseAngle, sinDeg } from './angle'

describe('angles', () => {
  it('normalises into 0–359', () => {
    expect([360, -15, 725, 12.4, 12.6].map(normaliseAngle)).toEqual([0, 345, 5, 12, 13])
  })

  it('is exact at right angles', () => {
    expect([cosDeg(90), sinDeg(180), cosDeg(270), sinDeg(-90)]).toEqual([0, 0, 0, -1])
  })

  it('steps to the next multiple', () => {
    expect([nextAngle(32, 90), nextAngle(32, 15), nextAngle(90, 90), nextAngle(350, 15), nextAngle(270, 90)]).toEqual([90, 45, 180, 0, 0])
  })
})
