import { describe, expect, it } from 'vitest'
import type { Rotation } from '../model'
import { localToRoom } from './frame'

const size = { w: 140, d: 70 }
const corner = { x: 0, y: 0, z: 0, w: 10, d: 5, h: 1 }

describe('localToRoom', () => {
  it('only offsets at rotation 0', () => {
    expect(localToRoom(corner, size, { x: 100, y: 0, rotation: 0 })).toEqual({ x: 100, y: 0, z: 0, w: 10, d: 5, h: 1 })
  })

  it('puts the back-left corner at the top-right at rotation 90', () => {
    expect(localToRoom(corner, size, { x: 0, y: 0, rotation: 90 })).toEqual({ x: 65, y: 0, z: 0, w: 5, d: 10, h: 1 })
  })

  it('puts the back-left corner at the bottom-right at rotation 180', () => {
    expect(localToRoom(corner, size, { x: 0, y: 0, rotation: 180 })).toEqual({ x: 130, y: 65, z: 0, w: 10, d: 5, h: 1 })
  })

  it.each([0, 90, 180, 270] as Rotation[])('maps the whole desk to the whole footprint at rotation %i', (rotation) => {
    const full = localToRoom({ x: 0, y: 0, z: 0, w: 140, d: 70, h: 1 }, size, { x: 10, y: 20, rotation })
    const turned = rotation === 90 || rotation === 270
    expect(full).toEqual({ x: 10, y: 20, z: 0, w: turned ? 70 : 140, d: turned ? 140 : 70, h: 1 })
  })
})
