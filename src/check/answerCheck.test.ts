import { describe, expect, it } from 'vitest'
import { loadInitial } from '../state/persistence'
import { runChecks } from '../domain/checks/runChecks'
import { resolveScene } from '../domain/scene/resolveScene'
import { openRoomHash, roomLinkHash, zippedRoomLinkHash } from '../state/roomLink'
import { answerCheck, EXAMPLE, type Assets } from './answerCheck'

const SITE = 'https://desk.example'
const spec = {
  name: 'Study',
  room: { width: 400, depth: 300 },
  doors: [{ wall: 'front', at: 'end' }],
  items: [
    { id: 'reading', kind: 'armchair', wall: 'back', at: 0 },
    { id: 'spare', kind: 'armchair', wall: 'back', at: 60 },
  ],
}
const short = 'name:Study;room:400x300;door:front@end;armchair:back@0,id=reading;armchair:back@60,id=spare'

async function get(query: string): Promise<string> {
  const answer = await answerCheck(new Request(`${SITE}/check${query}`))
  expect(answer.status).toBe(200)
  return answer.text()
}

describe('the check address', () => {
  it.each([
    ['short text', () => `?c=${short}`],
    ['short text, escaped', () => `?c=${encodeURIComponent(short)}`],
    ['JSON', () => roomLinkHash(spec).replace('#', '?')],
    ['a compressed spec', async () => (await zippedRoomLinkHash(spec)).replace('#', '?')],
  ])('checks a room given as %s', async (_name, query) => {
    const text = await get(await query())
    expect(text).toMatch(/^This room opens in Desk Planner\./)
    expect(text).toContain('- Fail: Armchair 1 overlaps Armchair 2 (20 cm). Armchair 1 and Armchair 2 overlap by 20 cm. Limit: no overlap. Ids: reading, spare')
    expect(text).toContain('Walking routes from the door are checked too')
    expect(text).toContain('Room: 400 by 300 cm')
  })

  it('gives a link that opens the same room', async () => {
    for (const query of [`?c=${short}`, roomLinkHash(spec).replace('#', '?')]) {
      const link = /https:\/\/desk\.example\/(#\S+)/.exec(await get(query))![1]!
      const opened = await loadInitial({ hash: link, storage: { getItem: () => null } })
      expect(opened.notice).toBeNull()
      expect(opened.state.layout.items.map((i) => i.id)).toEqual(['reading', 'spare'])
    }
    expect(await get(`?c=${short}`)).toContain(`${SITE}/#c=${short.replaceAll(';', '/')}`)
  })

  it.each([
    ['/ between entries', short.replaceAll(';', '/')],
    ['; escaped', short.replaceAll(';', '%3B')],
    ['everything escaped twice', encodeURIComponent(encodeURIComponent(short))],
    ['only the ; escaped twice', short.replaceAll(';', '%253B')],
    ['; turned into &', short.replaceAll(';', '&')],
    ['; turned into &amp;', short.replaceAll(';', '&amp;')],
    ['a parameter added by the tool', `${short}&utm_source=x`],
  ])('reads the whole room with %s', async (_name, text) => {
    for (const equals of ['=', '%3D']) {
      const answer = await get(`?c${equals}${text}`)
      expect(answer).toContain('Read: 1 room, 1 door, 2 items.')
      expect(answer).toContain(`${SITE}/#c=${short.replaceAll(';', '/')}\n`)
    }
  })

  it('refuses to pass a room when the tool may have dropped entries', async () => {
    const sent = 'name:Study;room:420x340,floor=oak;bed:left@start;wardrobe:back@start,color=navy;desk:right@20,monitors=27'
    const dropped = sent.replace(';bed:left@start', '').replaceAll(';', '&')
    for (const query of [dropped, dropped.replaceAll('&', '&amp;'), dropped.replace('room:420x340,floor=oak&', '')]) {
      const text = await get(`?c=${query}`)
      expect(text).toMatch(/^NOT CHECKED: entries are probably missing/)
      expect(text).toContain('desk')
      expect(text).not.toMatch(/passing|opens in Desk Planner|#c=/)
    }
  })

  it('reads the whole room when the tool adds = to entries without one', async () => {
    const text = await get('?c=name:Study&room:420x340=&bed:left@start=&desk:right@20,monitors=27')
    expect(text).toContain('Read: 1 room, 1 item, 1 desk.')
  })

  it('takes short text in the path, which survives tools that drop the query', async () => {
    for (const path of [short.replaceAll(';', '/'), short, encodeURIComponent(short), `${short.replaceAll(';', '/')}/?utm_source=x`]) {
      const answer = await answerCheck(new Request(`${SITE}/c/${path}`))
      const text = await answer.text()
      expect(text).toContain('Read: 1 room, 1 door, 2 items.')
      expect(text).toContain(`${SITE}/#c=${short.replaceAll(';', '/')}\n`)
    }
    for (const bare of ['/c', '/c/']) {
      expect(await (await answerCheck(new Request(SITE + bare))).text()).toMatch(/^NO ROOM RECEIVED/)
    }
  })

  it('lists the defaults it used', async () => {
    const text = await get('?c=room:400x300x240/door:front@20,hinge=end')
    expect(text).toContain("Not given, so defaults were used. Ask the person about any that matter:\n- doors[0]: width 80 cm, height 200 cm, opens inwards\n")
    expect(await get('?c=room:400x300x240')).not.toContain('Not given')
  })

  it('checks walking routes, with the same results as the app', async () => {
    const tight = 'room:420x340/door:left@start,swing=out/bed:back@start/wardrobe:back@end,width=120/desk:right@end,monitors=27+27~angle35,width=160,material=plywood/round-table:200x250,w=60'
    const room = await openRoomHash(`#c=${tight}`)
    const { layout, person, power } = room.ok ? room.state : expect.fail(room.reason)
    const failing = runChecks(resolveScene(layout, person), power).filter((c) => c.status === 'fail')
    expect(failing.map((c) => c.id.split(':')[0])).toEqual(['walkway', 'walkway'])
    const text = await get(`?c=${tight}`)
    expect(text).toContain('Checks: 2 failing')
    for (const { message } of failing) {
      expect(text).toContain(message)
    }
  })

  it('says so when it leaves the walking routes out', async () => {
    expect(await get('?c=room:400x300/bed:left')).toContain('Walking routes are NOT checked, because the room has no door.')
    const plants = Array.from({ length: 200 }, (_, i) => `plant:${50 + (i % 20) * 90}x${300 + Math.floor(i / 20) * 90}`)
    const big = await get(`?c=${['room:1900x1900', 'door:front', 'bed:back', ...plants].join('/')}`)
    expect(big).toContain('Walking routes are NOT checked, because this room is too big')
    expect(big).not.toContain('Walkway:')
  })

  it('draws the room as a text map', async () => {
    const text = await get('?c=room:400x300/door:left@20/bed:back@start/rug:200x150')
    expect(text).toContain('The room from above')
    expect(text).toMatch(/\n# D D D D D D D \. /)
    expect(text).toMatch(/\n[A-Z] = Double bed\n$/)
    expect(await get('?c=room:400x300')).not.toContain('from above')
  })

  it('has a guide whose example in codes opens and passes every check', async () => {
    const guide = await get('')
    const example = /\/c\/(r:\S+)/.exec(guide)![1]!
    const text = await get(`?c=${example}`)
    expect(text).toContain('Checks: 0 failing, 0 warnings')
    expect(text).not.toContain('had no effect')
    expect(text).toContain('Read: 1 room, 1 door, 3 items, 1 desk.')
  })

  it('reads JSON escaped twice', async () => {
    expect(await get(`?r=${encodeURIComponent(encodeURIComponent(JSON.stringify(spec)))}`)).toContain('Read: 1 room, 1 door, 2 items.')
  })

  it('counts everything it read, and says loudly when only the room arrived', async () => {
    const all = await get('?c=room:600x500/window:back/doorway:front/patio:left/socket:back@start/pipe:back@end/plant:300x250/desk:right')
    expect(all).toContain('Read: 1 room, 1 window, 1 doorway, 1 patio door, 2 sockets, switches, radiators or pipes, 1 item, 1 desk.')
    const cut = await get('?c=name:Study')
    expect(cut).toMatch(/^This room does not open yet/)
    expect(await get('?c=room:400x300')).toMatch(/^This room opens in Desk Planner, but it is EMPTY\.\nRead: 1 room and nothing else\./)
  })

  it('names every problem, and what had no effect', async () => {
    const broken = await get('?c=room:400x300;jacuzzi:back;bed:up')
    expect(broken).toMatch(/^This room does not open yet\. 2 problems: 1\) /)
    expect(broken).not.toContain('#c=')
    expect(await get('?c=room:400x300;bed:left,length=150')).toContain("- items[0] (bed): 'length' isn't a field; did you mean 'd'?")
  })

  it('takes a room, a link or short text in the body of a POST', async () => {
    for (const body of [JSON.stringify(spec), `${SITE}/#c=${short}`, short]) {
      const answer = await answerCheck(new Request(`${SITE}/check`, { method: 'POST', body }))
      expect(await answer.text()).toContain('This room opens')
    }
    const huge = await answerCheck(new Request(`${SITE}/check`, { method: 'POST', body: 'x'.repeat(200_000) }))
    expect(await huge.text()).toContain('too long')
  })

  it('explains itself when there is no room', async () => {
    const text = await get('')
    expect(text).toMatch(/^NO ROOM RECEIVED/)
    expect(text).toContain(`${SITE}/c/`)
    expect(text).toContain(`${SITE}/llms/furniture.txt`)
    expect(text.length).toBeLessThan(3500)
  })

  it('explains itself with entries that all work', async () => {
    const text = await get('')
    const entries = [...text.matchAll(/\b(?:door|window|desk|sofa|nightstand|picture):[\w@+~=,.-]*\w/g)].map((m) => m[0])
    expect(entries.length).toBeGreaterThanOrEqual(7)
    const answer = await get(`?c=${['room:600x500,floor=oak,walls=cream', 'bed:left@100', ...entries].join('/')}`)
    expect(answer).toMatch(/^This room opens/)
    expect(answer).not.toContain('no effect')
  })

  it('shows an example that passes every check, walking routes included', async () => {
    const room = await openRoomHash(`#c=${EXAMPLE}`)
    const { layout, person, power } = room.ok ? room.state : expect.fail(room.reason)
    const checks = runChecks(resolveScene(layout, person), power)
    expect(checks.some((c) => c.id.startsWith('walkway:'))).toBe(true)
    expect(checks.filter((c) => c.status !== 'pass').map((c) => c.message)).toEqual([])
  })

  it('ends the guide with the deployed version, when there is one', async () => {
    const guide = async (assets?: Assets) => (await answerCheck(new Request(`${SITE}/check`), assets)).text()
    const serving = (body: string, status = 200): Assets => ({ fetch: async () => new Response(body, { status }) })
    expect(await guide(serving('95f1c6f0a1b2c3d4e5f60718293a4b5c6d7e8f90\n'))).toMatch(/\nVersion: 95f1c6f\n$/)
    const failing: Assets = { fetch: () => Promise.reject(new Error('down')) }
    for (const assets of [undefined, serving('<!doctype html>'), serving('', 404), failing]) {
      const text = await guide(assets)
      expect(text).toMatch(/^NO ROOM RECEIVED/)
      expect(text).not.toContain('Version:')
    }
  })

  it('is never cached, indexed or read as a page', async () => {
    const { headers } = await answerCheck(new Request(`${SITE}/check?c=room:400x300`))
    expect(headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(headers.get('cache-control')).toBe('no-store')
    expect(headers.get('x-robots-tag')).toBe('noindex')
    expect(headers.get('x-content-type-options')).toBe('nosniff')
  })
})
