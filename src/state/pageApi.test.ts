import { describe, expect, it, vi } from 'vitest'
import template from '../../llms/json.txt?raw'
import type { PersistedState } from '../domain/schema'
import { loadRoom } from './pageApi'
import { roomLinkHash } from './roomLink'

const spec = {
  name: 'Study',
  room: { width: 300, depth: 280 },
  doors: [{ wall: 'front', at: 20 }],
  items: [{ kind: 'bed', wall: 'left' }],
  desks: [{ wall: 'back', computers: ['laptop'] }],
}

describe('deskPlanner.load', () => {
  it('is described in llms/json.txt with the answer it really gives', () => {
    expect(template).toContain('await window.deskPlanner.load(spec)')
    expect(template).toContain('{ ok: true, name, checks, ignored }')
    expect(template).toContain('{ ok: false, error }')
  })

  it('opens a room spec and answers with its checks as plain JSON', async () => {
    const open = vi.fn<(state: PersistedState) => void>()
    const answer = await loadRoom(spec, open)
    expect(open).toHaveBeenCalledOnce()
    expect(open.mock.lastCall?.[0].layout.name).toBe('Study')
    if (!answer.ok) {
      throw new Error(answer.error)
    }
    expect(answer.name).toBe('Study')
    expect(answer.checks.length).toBeGreaterThan(5)
    for (const check of answer.checks) {
      expect(['pass', 'warn', 'fail']).toContain(check.status)
      expect(check.message).not.toBe('')
    }
    expect(JSON.parse(JSON.stringify(answer))).toEqual(answer)
  })

  it('takes the spec as JSON text or as a room link too', async () => {
    for (const given of [JSON.stringify(spec), `https://desk.example/${roomLinkHash(spec)}`]) {
      const answer = await loadRoom(given, () => {})
      expect(answer.ok && answer.name).toBe('Study')
    }
  })

  it('answers with the reason and opens nothing when the spec is wrong', async () => {
    const open = vi.fn<(state: PersistedState) => void>()
    expect(await loadRoom({ room: { width: 300, depth: 300 }, items: [{ kind: 'piano' }] }, open)).toEqual({
      ok: false,
      error: "items[0]: unknown kind 'piano'",
    })
    expect(await loadRoom(undefined, open)).toEqual({ ok: false, error: 'give the room spec, as an object or as JSON text' })
    expect(open).not.toHaveBeenCalled()
  })
})
