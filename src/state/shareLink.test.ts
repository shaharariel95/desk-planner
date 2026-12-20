import { describe, expect, it } from 'vitest'
import { demoAfterWs } from '../domain/checks/testLayouts'
import { toPersisted } from '../domain/schema'
import { initialEditorState } from './reducer'
import { decodeShare, encodeShare, shareHash, tokenFromHash } from './shareLink'

function demoState() {
  return toPersisted({ ...initialEditorState(), layout: demoAfterWs() })
}

describe('share link', () => {
  it('round-trips the demo after through the link', async () => {
    const state = demoState()
    expect(await decodeShare(await encodeShare(state))).toEqual({ ok: true, state })
  })

  it('keeps the demo after link under 2000 characters', async () => {
    const token = await encodeShare(demoState())
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(`https://desk.shaharariel.dev/${shareHash(token)}`.length).toBeLessThan(2000)
  })

  it('reports garbage as unreadable', async () => {
    const random = btoa(String.fromCharCode(...Array.from({ length: 64 }, (_, i) => (i * 97 + 13) % 256)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
    for (const token of ['!!!', '', random]) {
      expect(await decodeShare(token)).toEqual({ ok: false, reason: 'unreadable' })
    }
  })

  it('reports a decodable but invalid state as invalid', async () => {
    const state = demoState()
    const broken = { ...state, layout: { ...state.layout, room: { ...state.layout.room, height: -1 } } }
    expect(await decodeShare(await encodeShare(broken))).toEqual({ ok: false, reason: 'invalid' })
  })

  it('reads the token from #s= and ignores other hashes', () => {
    expect(tokenFromHash('#s=abc_-1')).toBe('abc_-1')
    expect(tokenFromHash(shareHash('xyz'))).toBe('xyz')
    expect(tokenFromHash('')).toBeNull()
    expect(tokenFromHash('#plan')).toBeNull()
    expect(tokenFromHash('#s=')).toBeNull()
  })
})
