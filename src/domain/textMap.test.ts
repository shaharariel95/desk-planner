import { describe, expect, it } from 'vitest'
import { resolveScene } from './scene/resolveScene'
import { expandSpec } from './spec/expandSpec'
import { parseCompact } from './spec/compactSpec'
import { textMap } from './textMap'

function mapOf(text: string): string[] {
  const room = expandSpec(parseCompact(text))
  return textMap(resolveScene(room.ok ? room.layout : expect.fail(room.error)))
}

describe('textMap', () => {
  it('draws the room from above, with the walls, openings and furniture where they are', () => {
    expect(mapOf('room:200x160/door:left@20,width=80/window:back@60,width=80/bed-single:right@start,w=100,d=80/plant:30x30,w=20,d=20')).toEqual([
      '# # # # = = = = # # # #',
      '# . . . . . . S S S S #',
      '# . P . . . . S S S S #',
      '# . . . . . . S S S S #',
      '/ . . . . . . S S S S #',
      '/ . . . . . . S S S S #',
      '/ . . . . . . . . . . #',
      '/ . . . . . . . . . . #',
      '# . . . . . . . . . . #',
      '# # # # # # # # # # # #',
      'S = Single bed, P = Plant',
    ])
  })

  it('gives each thing its own letter, under the name the checks use', () => {
    const key = mapOf('room:500x400/wardrobe:back@0/desk:right@100/sofa:left@200/dining-chair:250x200/dining-chair:320x200').at(-1)!
    const letters = key.split(', ').map((part) => part.split(' = ')[0])
    expect(new Set(letters).size).toBe(letters.length)
    expect(key).toContain('Dining chair 1')
    expect(key).toContain('Dining chair 2')
    expect(key).toContain('Chair at Workstation')
  })

  it('shows small things on top of big ones, and leaves out rugs and things on the wall', () => {
    const map = mapOf('room:400x300/rug:200x150/table:200x150/dining-chair:200x120/picture:back@100')
    expect(map.at(-1)).toMatch(/Dining chair/)
    expect(map.join('\n')).not.toMatch(/Rug|Picture/)
    expect(map.slice(0, -1).join('')).toContain(map.at(-1)!.match(/(\S) = Dining chair/)![1])
  })

  it('marks what is outside a room that is not a rectangle', () => {
    const map = mapOf('room:0x0+400x0+400x200+200x200+200x400+0x400,names=A+B+C+D+E+F/door:C@40,width=80')
    expect(map[1]).toBe(`# ${'. '.repeat(20)}#`)
    expect(map[15]).toBe(`# ${'. '.repeat(10)}${'# '.repeat(10)}#`)
    expect(map[11]!.split('/').length - 1).toBe(4)
  })

  it('keeps the map small in a huge room, and still shows thin and tiny things', () => {
    const map = mapOf('room:1900x1500/bookshelf:back@100,w=80,d=5/plant:1000x700,w=10,d=10')
    expect(Math.max(...map.slice(0, -1).map((l) => l.length))).toBeLessThanOrEqual(83)
    for (const [, letter] of map.at(-1)!.matchAll(/(\S) = /g)) {
      expect(map.slice(0, -1).join('')).toContain(letter)
    }
  })

  it('never uses one letter twice, even with more kinds of thing than letters', () => {
    const plants = Array.from({ length: 70 }, (_, i) => `plant:${50 + (i % 10) * 60}x${50 + Math.floor(i / 10) * 60},label=Plant_number_${i}`)
    const key = mapOf(['room:700x700', ...plants].join('/')).at(-1)!
    const letters = key.split(', ').map((p) => p.split(' = ')[0]!).filter((l) => l !== '*')
    expect(new Set(letters).size).toBe(letters.length)
    expect(key).toContain('* = ')
  })

  it('takes labels in any script', () => {
    expect(mapOf('room:300x300/plant:150x150,label=עציץ').at(-1)).toMatch(/^[A-Z] = עציץ$/)
  })
})
