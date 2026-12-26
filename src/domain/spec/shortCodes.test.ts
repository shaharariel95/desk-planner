import { describe, expect, it } from 'vitest'
import { readPastedRoom } from '../../state/roomLink'
import { parseCompact } from './compactSpec'
import { SPEC_KINDS } from './roomSpec'
import { ENTRY_CODES } from './shortCodes'

describe('short codes', () => {
  it('stand for the full words', () => {
    const full =
      'name:Office/room:420x340,floor=oak/door:left@20,swing=out,hinge=end/window:right@center,width=140/bed-double:back@60,id=main,color=darkgreen/nightstand:beside=main,side=right/desk:right@90.5,width=160,depth=80,monitors=27+27~angle25,computers=tower+laptop,material=plywood,standing=66-125/dining-chair:120x305,rotation=180'
    const codes =
      'name:Office/r:420x340,floor=oak/d:l20,sw=out,hg=end/w:rc,w=140/bd:b60,id=main,c=darkgreen/ns:b=main,s=r/dk:r90.5,w=160,d=80,m=27+27~a25,p=tower+laptop,mt=plywood,st=66-125/dc:120x305,r=180'
    const widths = (text: string) => text.replaceAll('width=', 'w=').replaceAll('depth=', 'd=')
    expect(parseCompact(codes)).toEqual(parseCompact(widths(full)))
    expect(codes.length).toBeLessThan(full.length * 0.65)
  })

  it('read a wall with or without the @, and mix with full words', () => {
    for (const place of ['bs', 'b@s', 'b@start', 'back@s', 'back@start']) {
      expect(parseCompact(`bed:${place}`), place).toEqual({ items: [{ kind: 'bed', wall: 'back', at: 'start' }] })
    }
    expect(parseCompact('sf:f')).toEqual({ items: [{ kind: 'sofa', wall: 'front' }] })
    expect(parseCompact('sf:re')).toEqual({ items: [{ kind: 'sofa', wall: 'right', at: 'end' }] })
    expect(parseCompact('pc:above=bd/dk:u=w')).toEqual({ items: [{ kind: 'picture', above: 'bed-double' }], desks: [{ under: 'window' }] })
  })

  it('leave alone walls and ids the room names itself', () => {
    expect(parseCompact('room:0x0+400x0+400x300,names=b+l2+C/bed:b@20/sofa:l2')).toMatchObject({ items: [{ wall: 'b', at: 20 }, { wall: 'l2' }] })
    expect(parseCompact('bed:left,id=bd/sofa:right,id=w/ns:b=bd/tv:above=w')).toMatchObject({ items: [{}, {}, { beside: 'bd' }, { above: 'w' }] })
  })

  it('never change a name, a label or an id', () => {
    expect(parseCompact('name:bd/bed:left,label=w,id=dk')).toEqual({ name: 'bd', items: [{ kind: 'bed', wall: 'left', label: 'w', id: 'dk' }] })
  })

  it('cover every furniture kind', () => {
    const words = Object.values(ENTRY_CODES)
    expect(SPEC_KINDS.filter((k) => k !== 'tv' && !words.includes(k))).toEqual([])
    expect(new Set(words).size).toBe(words.length)
  })
})

describe('a room pasted in short codes', () => {
  it('opens', async () => {
    const room = await readPastedRoom('r:400x300/bd:bs/dk:r20')
    expect(room.ok ? room.state.layout.items.map((i) => i.kind) : room.reason).toEqual(['bed-double'])
  })
})
