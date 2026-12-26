import { expect, it } from 'vitest'
import { expandSpec } from './expandSpec'
import { exportSpec } from './exportSpec'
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

it('makes a round table round when only one size is given, and keeps two sizes', () => {
  const sizes = (size: object) => {
    const r = expandSpec({ room: { width: 400, depth: 300 }, items: [{ kind: 'round table', x: 200, y: 150, ...size }] })
    return r.ok ? [r.layout.items[0]!.w, r.layout.items[0]!.d] : expect.fail(r.error)
  }
  expect([{ w: 60 }, { depth: 70 }, { width: 60, d: 100 }, {}].map(sizes)).toEqual([[60, 60], [70, 70], [60, 100], [100, 100]])
})

it('exports an oval table so that it comes back the same', () => {
  const made = expandSpec({ room: { width: 400, depth: 300 }, items: [{ kind: 'round-table', x: 200, y: 150, w: 60, d: 100 }] })
  const layout = made.ok ? made.layout : expect.fail(made.error)
  expect(expandSpec(exportSpec(layout))).toMatchObject({ ok: true, layout: { items: [{ w: 60, d: 100 }] } })
})
