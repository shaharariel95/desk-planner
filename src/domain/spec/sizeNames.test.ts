import { expect, it } from 'vitest'
import { expandSpec } from './expandSpec'
import { withSizeNames } from './sizeNames'

const long = {
  room: { width: 400, depth: 300, height: 240 },
  doors: [{ wall: 'front', width: 90, height: 210 }],
  items: [{ kind: 'wardrobe', wall: 'back', width: 120, depth: 55, height: 220 }],
  desks: [{ wall: 'right', width: 160, depth: 80, height: 72 }],
}
const short = {
  room: { w: 400, d: 300, h: 240 },
  doors: [{ wall: 'front', w: 90, h: 210 }],
  items: [{ kind: 'wardrobe', wall: 'back', w: 120, d: 55, h: 220 }],
  desks: [{ wall: 'right', w: 160, d: 80, h: 72 }],
}

it('takes w, d and h or width, depth and height in every part of a spec', () => {
  const a = expandSpec(long)
  expect(a).toMatchObject({ ok: true, ignored: [], layout: { items: [{ w: 120, d: 55, h: 220 }] } })
  expect(expandSpec(short)).toEqual(a)
})

it('changes neither the input nor what it does not know', () => {
  const door = { wall: 'front', depth: 5 }
  const both = { kind: 'bed', w: 90, width: 100 }
  const input = { room: { w: 400, d: 300 }, doors: [door], items: [both, 'x'], desks: 'none' }
  const before = structuredClone(input)
  expect(withSizeNames(input)).toMatchObject({ doors: [door], items: [both, 'x'], desks: 'none' })
  expect(input).toEqual(before)
  expect([null, 3, []].map(withSizeNames)).toEqual([null, 3, []])
})
