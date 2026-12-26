import { describe, expect, it } from 'vitest'
import { parseCompact, tidyCompact } from './compactSpec'
import { expandSpec } from './expandSpec'

describe('parseCompact', () => {
  it('writes the llms.txt example in a fraction of its length', () => {
    const text = 'name:Bedroom_office;room:360x320;door:front@end,hinge=end;window:back,id=win,width=120;double_bed:left@100,id=bed;nightstand:beside=bed,side=right;picture:above=bed;wardrobe:right@end;desk:under=win,monitors=27,computers=tower'
    expect(parseCompact(text)).toEqual({
      name: 'Bedroom office',
      room: { width: 360, depth: 320 },
      doors: [{ wall: 'front', at: 'end', hinge: 'end' }],
      windows: [{ wall: 'back', id: 'win', width: 120 }],
      items: [
        { kind: 'double bed', wall: 'left', at: 100, id: 'bed' },
        { kind: 'nightstand', beside: 'bed', side: 'right' },
        { kind: 'picture', above: 'bed' },
        { kind: 'wardrobe', wall: 'right', at: 'end' },
      ],
      desks: [{ under: 'win', monitors: [27], computers: ['tower'] }],
    })
  })

  it('reads a room by its corners, walls by number, and loose things by their centre', () => {
    const spec = parseCompact('room:0x0+500x0+500x400+-50x400,height=260,names=Long_wall+Side;units:in;sofa:3@12.5;plant:200x150,rotation=45;socket:Side@start')
    expect(spec).toEqual({
      room: { corners: [[0, 0], [500, 0], [500, 400], [-50, 400]], height: 260, names: ['Long wall', 'Side'] },
      units: 'in',
      items: [{ kind: 'sofa', wall: 'Wall 3', at: 12.5 }, { kind: 'plant', x: 200, y: 150, rotation: 45 }],
      features: [{ kind: 'socket', wall: 'Side', at: 'start' }],
    })
  })

  it('reads a ceiling height, monitors with options, standing ranges and no chair', () => {
    const spec = parseCompact('room:400x300x240;desk:back,monitors=27~angle35+dell-u2724d~arm+32~arm~portrait,standing=60-120,chair=no;desk:left,standing')
    expect(spec).toEqual({
      room: { width: 400, depth: 300, height: 240 },
      desks: [
        { wall: 'back', monitors: [{ size: 27, angle: 35 }, { model: 'dell-u2724d', arm: true }, { size: 32, arm: true, portrait: true }], standing: { lowest: 60, highest: 120 }, chair: false },
        { wall: 'left', standing: true },
      ],
    })
  })

  it('leaves mistakes for the spec to name', () => {
    const result = expandSpec(parseCompact('room:400x300;lamppost:back;bed:up;sofa:back,at=soon'))
    expect(result.ok ? '' : result.error).toMatch(/^3 problems: .*unknown kind 'lamppost'.*no wall 'up'|^3 problems: .*items\[2\]\.at/)
    expect(expandSpec(parseCompact('bed:left'))).toMatchObject({ ok: false, error: expect.stringContaining('room: give') })
    expect(expandSpec(parseCompact('room:big'))).toMatchObject({ ok: false, error: expect.stringContaining('room.width: ') })
    const odd = expandSpec(parseCompact('room:400x300;bed:left,length=150'))
    expect(odd).toMatchObject({ ok: true, ignored: ["items[0] (bed): 'length' isn't a field; did you mean 'd'?"] })
  })

  it('splits entries at / the same as at ; or a new line, and leaves a / in a label alone', () => {
    const text = 'name:A/B;room:400x300;bed:left@10,label=Mum/Dad;desk:right,monitors=27'
    const spec = parseCompact(text)
    expect(spec).toMatchObject({ name: 'A/B', items: [{ kind: 'bed', at: 10, label: 'Mum/Dad' }], desks: [{ wall: 'right' }] })
    expect(parseCompact(text.replaceAll(';', '/'))).toEqual(spec)
    expect(parseCompact(text.replaceAll(';', '\n'))).toEqual(spec)
    expect(parseCompact(`${text.replace(';', '/')}/`)).toEqual(spec)
  })

  it('tidies text into a form that survives in a link', () => {
    expect(tidyCompact(' name:My room ;\nroom:400x300; rug:200x150,color=#aabbcc;')).toBe('name:My_room/room:400x300/rug:200x150,color=%23aabbcc')
    expect(decodeURIComponent(tidyCompact('room:400x300;bed:left,label=חדר'))).toBe('room:400x300/bed:left,label=חדר')
  })
})
