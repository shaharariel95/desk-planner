import { expect, it } from 'vitest'
import { expandSpec } from './expandSpec'
import { parseCompact } from './compactSpec'

function assumed(text: string): string[] {
  const r = expandSpec(parseCompact(text))
  return r.ok ? r.assumed : expect.fail(r.error)
}

it('lists what the spec left to the defaults, with the values used', () => {
  expect(assumed('room:400x300/door:front@20/window:back/bed:left@start,w=150/desk:right@0,depth=80')).toEqual([
    'room: ceiling height 250 cm',
    'doors[0]: width 80 cm, height 200 cm, opens inwards, hinge at the start',
    'windows[0]: centred on its wall, width 100 cm, height 120 cm, sill 90 cm',
    'items[0] (bed): depth 200 cm, height 50 cm',
    'desks[0]: width 140 cm, height 74 cm, chipboard top, no monitors',
  ])
})

it('lists nothing for a spec that says it all', () => {
  const text = 'room:400x300x240/door:front@20,width=90,height=210,swing=out,hinge=end/bed:left@0,w=150,d=200,h=40/desk:right@0,width=160,depth=80,standing=66-120,material=plywood,monitors=27'
  expect(assumed(text)).toEqual([])
  expect(assumed(text.replace('66-120', 'true'))).toEqual(['desks[0]: standing range 65 to 125 cm'])
})

it('says nothing about a second size of a round table, which follows the first', () => {
  expect(assumed('room:400x300x240/round-table:200x150,w=60')).toEqual(['items[0] (round-table): height 75 cm'])
})
