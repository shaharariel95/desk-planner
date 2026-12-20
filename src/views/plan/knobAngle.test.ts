import { describe, expect, it } from 'vitest'
import { knobAngle } from './knobAngle'

const centre = { x: 0, y: 0 }
const at = (deg: number) => ({ x: 50 * Math.sin((deg * Math.PI) / 180), y: -50 * Math.cos((deg * Math.PI) / 180) })

describe('knobAngle', () => {
  it('reads 0° straight above the back edge and snaps to 15°', () => {
    expect(knobAngle(centre, { x: 0, y: -50 }, false)).toBe(0)
    expect(knobAngle(centre, { x: 50, y: 0 }, false)).toBe(90)
    expect(knobAngle(centre, at(37), false)).toBe(30)
    expect(knobAngle(centre, at(37), true)).toBe(37)
  })

  it('wraps past 359°', () => {
    expect(knobAngle(centre, at(-10), false)).toBe(345)
    expect(knobAngle(centre, at(-10), true)).toBe(350)
    expect(knobAngle(centre, at(-1), true)).toBe(359)
    expect(knobAngle(centre, at(-1), false)).toBe(0)
    expect(knobAngle(centre, at(-0.4), true)).toBe(0)
    expect(knobAngle(centre, at(355), false)).toBe(0)
  })
})
