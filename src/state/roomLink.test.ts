import { describe, expect, it } from 'vitest'
import template from '../../llms/json.txt?raw'
import { decodeRoomLink, decodeZippedRoomLink, openRoomHash, readPastedRoom, roomLinkHash, zippedRoomLinkHash } from './roomLink'
import { hasRoomSpec } from './shareLink'

const doc = template.replaceAll('%VITE_SITE_URL%', String(import.meta.env.VITE_SITE_URL))

const spec = { name: 'Study', room: { width: 300, depth: 280 }, items: [{ kind: 'bed', wall: 'left' }] }

describe('room links', () => {
  it('carries the spec as plain, URL-encoded JSON after #r=', () => {
    const hash = roomLinkHash(spec)
    expect(hash.startsWith('#r=%7B')).toBe(true)
    expect(['#r=x', '#z=x', '#c=x'].every(hasRoomSpec)).toBe(true)
    expect(['#s=abc', '#r=', ''].some(hasRoomSpec)).toBe(false)
  })

  it('opens short text, also with the character after the link or as bare text', async () => {
    const short = 'name:Study;room:300x280;bed:left@10'
    for (const text of [`https://desk.example/#c=${short}`, `[Open it](https://desk.example/#c=${short}).`, `\`#c=${encodeURIComponent(short)}\``, short]) {
      const r = await readPastedRoom(text)
      expect(r.ok ? [r.state.layout.name, r.state.layout.items.length] : r.reason).toEqual(['Study', 1])
    }
    expect(await openRoomHash('#c=%E0%A4%A')).toEqual({ ok: false, reason: 'the link is cut off or garbled' })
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

  it('opens the example in llms/json.txt, whose link carries the same spec as its JSON', () => {
    const json = doc.slice(doc.indexOf('```json') + 7, doc.indexOf('```', doc.indexOf('```json') + 7))
    const link = /\(https:\/\/desk\.shaharariel\.dev\/#r=([^)]+)\)/.exec(doc)?.[1] ?? ''
    expect(JSON.parse(decodeURIComponent(link))).toEqual(JSON.parse(json))
    const r = decodeRoomLink(link)
    expect(r.ok ? r.state.layout.items.map((i) => i.kind) : r.reason).toEqual(['bed-double', 'nightstand', 'picture', 'wardrobe'])
  })

  it('opens a compressed #z= link holding the same spec', async () => {
    const hash = await zippedRoomLinkHash(spec)
    expect(hash).toMatch(/^#z=[A-Za-z0-9_-]+$/)
    expect(hash.length).toBeLessThan(roomLinkHash(spec).length)
    const r = await openRoomHash(hash)
    expect(r.ok && r.state.layout.name).toBe('Study')
    expect(await decodeZippedRoomLink('not!base64')).toEqual({ ok: false, reason: 'the link is cut off or garbled' })
  })

  it('opens a #z= token made by the Python recipe in llms/json.txt', async () => {
    const token = 'q1bKS8xNVbJSUAqoVCjKz89V0lFQAtNWCtVK5ZkpJRlAlrGBAVA4JbUAzDOyMKgFcjNLUnOLgdzoaqXszLwUkBlJqSkg_eWJOTkgbk5qWolSbWwtAA'
    const r = await decodeZippedRoomLink(token)
    expect(r.ok && r.state.layout.name).toBe('Py room')
    expect(doc).toContain('zlib.compress(data, 9, wbits=-15)')
  })

  it('opens the link printed by the JavaScript snippet in llms/json.txt, run as it is', async () => {
    const code = /```js\n([\s\S]*?)```/.exec(doc)?.[1] ?? ''
    const printed: string[] = []
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (...args: string[]) => (log: { log: (s: string) => void }) => Promise<void>
    await new AsyncFunction('console', code)({ log: (s) => void printed.push(s) })
    const hash = /#z=[A-Za-z0-9_-]+$/.exec(printed[0] ?? '')?.[0] ?? ''
    const r = await openRoomHash(hash)
    expect(r.ok && r.state.layout.items.map((i) => i.kind)).toEqual(['bed-double'])
  })

  it('reads a pasted room: plain JSON, a fenced JSON block, or a whole link', async () => {
    const json = JSON.stringify(spec, null, 2)
    const pasted = [
      json,
      `Here's your room:\n\n\`\`\`json\n${json}\n\`\`\`\n\nOpen it in the app.`,
      `https://desk.example/${roomLinkHash(spec)}`,
      `  https://desk.example/${await zippedRoomLinkHash(spec)}\n`,
    ]
    for (const text of pasted) {
      const r = await readPastedRoom(text)
      expect(r.ok && r.state.layout.name).toBe('Study')
    }
  })

  it('says what is wrong with a pasted room', async () => {
    expect(await readPastedRoom('   ')).toEqual({ ok: false, reason: 'paste a room spec or a room link first' })
    expect(await readPastedRoom('a lovely room')).toEqual({ ok: false, reason: "the spec isn't valid JSON" })
    expect(await readPastedRoom('{"room":{"width":300,"depth":300},"items":[{"kind":"piano","x":1,"y":1}]}')).toEqual({
      ok: false,
      reason: "items[0]: unknown kind 'piano'",
    })
  })

  it('says why a link is broken', () => {
    expect(decodeRoomLink('%E0%A4%A')).toEqual({ ok: false, reason: 'the link is cut off or garbled' })
    expect(decodeRoomLink('%7Broom')).toEqual({ ok: false, reason: "the spec isn't valid JSON" })
    expect(decodeRoomLink(encodeURIComponent('{"room":{"width":300,"depth":300},"items":[{"kind":"piano","x":1,"y":1}]}'))).toEqual({
      ok: false,
      reason: "items[0]: unknown kind 'piano'",
    })
    expect(decodeRoomLink(encodeURIComponent('{"room":{"width":90000,"depth":300}}'))).toEqual({
      ok: false,
      reason: 'the room or something in it is larger than the app allows',
    })
  })
})

it('reads short text pasted in a code block or on several lines', async () => {
  for (const text of ['Here you go:\n\n```\nname:Study/room:300x280/bed:left\n```\nEnjoy!', '```text\nroom:300x280;bed:left\n```', 'name:Study\nroom:300x280\nbed:left']) {
    const r = await readPastedRoom(text)
    expect(r.ok ? r.state.layout.items.length : r.reason).toBe(1)
  }
})
