import { describe, expect, it } from 'vitest'
import doc from '../../public/llms.txt?raw'
import { decodeRoomLink, roomLinkHash } from './roomLink'
import { roomSpecFromHash } from './shareLink'

const spec = { name: 'Study', room: { width: 300, depth: 280 }, items: [{ kind: 'bed', wall: 'left' }] }

describe('room links', () => {
  it('carries the spec as plain, URL-encoded JSON after #r=', () => {
    const hash = roomLinkHash(spec)
    expect(hash.startsWith('#r=%7B')).toBe(true)
    expect(roomSpecFromHash(hash)).toBe(hash.slice(3))
    expect(roomSpecFromHash('#s=abc')).toBeNull()
    expect(roomSpecFromHash('#r=')).toBeNull()
  })

  it('opens a spec link as a full plan in centimetres or inches', () => {
    const r = decodeRoomLink(roomLinkHash(spec).slice(3))
    expect(r.ok && r.state.layout.name).toBe('Study')
    expect(r.ok && r.state.units).toBe('cm')
    const inches = decodeRoomLink(roomLinkHash({ ...spec, units: 'in', room: { width: 120, depth: 110 } }).slice(3))
    expect(inches.ok && inches.state.units).toBe('in')
  })

  it('also reads JSON pasted into the link without encoding', () => {
    const r = decodeRoomLink(JSON.stringify(spec))
    expect(r.ok).toBe(true)
  })

  it('opens the example in llms.txt, whose link carries the same spec as its JSON', () => {
    const json = doc.slice(doc.indexOf('```json') + 7, doc.indexOf('```', doc.indexOf('```json') + 7))
    const link = /\(https:\/\/desk\.shaharariel\.dev\/#r=([^)]+)\)/.exec(doc)?.[1] ?? ''
    expect(JSON.parse(decodeURIComponent(link))).toEqual(JSON.parse(json))
    const r = decodeRoomLink(link)
    expect(r.ok ? r.state.layout.items.map((i) => i.kind) : r.reason).toEqual(['bed-double', 'nightstand', 'picture', 'wardrobe'])
  })

  it('says why a link is broken', () => {
    expect(decodeRoomLink('%E0%A4%A')).toEqual({ ok: false, reason: 'the link is cut off or garbled' })
    expect(decodeRoomLink('%7Broom')).toEqual({ ok: false, reason: "the spec isn't valid JSON" })
    expect(decodeRoomLink(encodeURIComponent('{"room":{"width":300,"depth":300},"items":[{"kind":"lamp","x":1,"y":1}]}'))).toEqual({
      ok: false,
      reason: "items[0]: unknown kind 'lamp'",
    })
    expect(decodeRoomLink(encodeURIComponent('{"room":{"width":90000,"depth":300}}'))).toEqual({
      ok: false,
      reason: 'the room or something in it is larger than the app allows',
    })
  })
})
