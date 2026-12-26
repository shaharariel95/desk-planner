import { describe, expect, it } from 'vitest'
import { washOf } from '../views/tint'
import { COLOUR_NAMES, colourFrom, colourName } from './colour'
import { describeChange, diffLayouts } from './compare/diff'
import { describeLayout } from './describe'
import type { Layout } from './model'
import { resolveScene } from './scene/resolveScene'
import { expandSpec, type ExpandResult } from './spec/expandSpec'
import { exportSpec } from './spec/exportSpec'
import { parseCompact } from './spec/compactSpec'

function made(result: ExpandResult): { layout: Layout; ignored: string[] } {
  return result.ok ? result : expect.fail(result.error)
}

const TEXT = 'room:400x300,floor=oak,walls=112233;sofa:back,color=Dark_green;rug:200x200,color=%23AbC;desk:left,color=black;plant:50x50'.replace('%23', '#')

describe('colours', () => {
  it('reads names in any spelling and hex with or without #', () => {
    expect(['Dark Gray', 'dark_grey', 'dark-grey'].map(colourFrom)).toEqual(Array(3).fill(COLOUR_NAMES['dark grey']))
    expect(['#4A6fa5', '4a6fa5', '#fff', 'puce', '', '12345', 'constructor', '#fff;x'].map(colourFrom)).toEqual(['#4a6fa5', '#4a6fa5', '#ffffff', null, null, null, null, null])
    expect(Object.values(COLOUR_NAMES).every((hex) => /^#[0-9a-f]{6}$/.test(hex))).toBe(true)
    expect([colourName(COLOUR_NAMES.sage!), colourName('#010203')]).toEqual(['sage', '#010203'])
  })

  it('go from short text to the drawing, its words and back out in the spec', () => {
    const { layout, ignored } = made(expandSpec(parseCompact(TEXT)))
    expect(ignored).toEqual([])
    const scene = resolveScene(layout)
    expect([scene.room.floorColor, scene.room.wallColor]).toEqual([COLOUR_NAMES.oak, '#112233'])
    const colours = Object.fromEntries(scene.boxes.filter((b) => b.color).map((b) => [b.kind ?? b.role, b.color]))
    expect(colours).toEqual({ sofa: COLOUR_NAMES['dark green'], rug: '#aabbcc', 'desk-top': COLOUR_NAMES.black })
    const words = describeLayout(scene, [], 'cm').join('\n')
    expect(words).toMatch(/Floor: oak\.\nWalls: #112233\.[^]*Sofa, dark green, [^]*Workstation: black desk/)
    const again = made(expandSpec(exportSpec(layout))).layout
    expect(diffLayouts(layout, again)).toEqual([])
    expect(again.room).toEqual(layout.room)
  })

  it('keeps the usual colour and says so when a name is unknown', () => {
    const { layout, ignored } = made(expandSpec({ room: { width: 300, depth: 300, walls: 'puce' }, items: [{ kind: 'sofa', wall: 'back', color: 'mist' }] }))
    expect([layout.room.wallColor, layout.items[0]?.color]).toEqual([undefined, undefined])
    expect(ignored.map((n) => n.split("'")[0])).toEqual(['room.walls: ', 'items[0].color: '])
  })

  it('are named among the changes', () => {
    const { layout } = made(expandSpec(parseCompact(TEXT)))
    const { floorColor: _, ...room } = layout.room
    const [sofa, ...rest] = layout.items
    const after = { ...layout, room, items: [{ ...sofa!, color: COLOUR_NAMES.navy! }, ...rest] }
    expect(diffLayouts(layout, after).map((c) => describeChange(c, 'cm'))).toEqual(['Put the floor back to the usual colour.', 'Coloured Sofa navy.'])
  })

  it('are drawn as a wash that keeps labels at 4.5 to 1 or better', () => {
    const light = (hex: string): number => {
      const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
        const c = parseInt(hex.slice(at, at + 2), 16) / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    for (const hex of ['#000000', '#0000ff', '#ff0000', ...Object.values(COLOUR_NAMES)]) {
      expect((light(washOf(hex)) + 0.05) / (light('#2b3036') + 0.05), hex).toBeGreaterThan(4.5)
    }
  })
})
