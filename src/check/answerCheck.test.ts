import { describe, expect, it } from 'vitest'
import { loadInitial } from '../state/persistence'
import { runChecks } from '../domain/checks/runChecks'
import { resolveScene } from '../domain/scene/resolveScene'
import { openRoomHash, roomLinkHash, zippedRoomLinkHash } from '../state/roomLink'
import { answerCheck, EXAMPLE } from './answerCheck'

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
    expect(text).toContain('Walking routes are not checked here')
    expect(text).toContain('Room: 400 by 300 cm')
  })

  it('gives a link that opens the same room', async () => {
    for (const query of [`?c=${short}`, roomLinkHash(spec).replace('#', '?')]) {
      const link = /https:\/\/desk\.example\/(#\S+)/.exec(await get(query))![1]!
      const opened = await loadInitial({ hash: link, storage: { getItem: () => null } })
      expect(opened.notice).toBeNull()
      expect(opened.state.layout.items.map((i) => i.id)).toEqual(['reading', 'spare'])
    }
    expect(await get(`?c=${short}`)).toContain(`${SITE}/#c=${short}`)
  })

  it('names every problem, and what had no effect', async () => {
    const broken = await get('?c=room:400x300;jacuzzi:back;bed:up')
    expect(broken).toMatch(/^This room does not open yet\. 2 problems: 1\) /)
    expect(broken).not.toContain('#c=')
    expect(await get('?c=room:400x300;bed:left,width=150')).toContain("- items[0] (bed): 'width' isn't a field; did you mean 'w'?")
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
    expect(text).toContain(`${SITE}/check?c=`)
    expect(text).toContain(`${SITE}/llms.txt`)
  })

  it('shows an example that passes every check, walking routes included', async () => {
    const room = await openRoomHash(`#c=${EXAMPLE}`)
    const { layout, person, power } = room.ok ? room.state : expect.fail(room.reason)
    const checks = runChecks(resolveScene(layout, person), power)
    expect(checks.some((c) => c.id.startsWith('walkway:'))).toBe(true)
    expect(checks.filter((c) => c.status !== 'pass').map((c) => c.message)).toEqual([])
  })

  it('is never cached, indexed or read as a page', async () => {
    const { headers } = await answerCheck(new Request(`${SITE}/check?c=room:400x300`))
    expect(headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(headers.get('cache-control')).toBe('no-store')
    expect(headers.get('x-robots-tag')).toBe('noindex')
    expect(headers.get('x-content-type-options')).toBe('nosniff')
  })
})
