import { describe, expect, it } from 'vitest'
import { demoAfterWs, demoBeforeWs } from '../domain/checks/testLayouts'
import { SCHEMA_VERSION, toPersisted } from '../domain/schema'
import { fileName, hasPlanLink, loadInitial, parseFile, STORAGE_KEY, toEditorState } from './persistence'
import { initialEditorState } from './reducer'
import { roomLinkHash, zippedRoomLinkHash } from './roomLink'
import { encodeShare, shareHash } from './shareLink'

function storageWith(value: string | null) {
  return { getItem: (key: string) => (key === STORAGE_KEY ? value : null) }
}

const saved = toPersisted({ ...initialEditorState(), layout: demoBeforeWs(), units: 'in' })
const linked = toPersisted({ ...initialEditorState(), layout: demoAfterWs() })

describe('loading the first plan', () => {
  it('loads a valid link before the saved plan', async () => {
    const hash = shareHash(await encodeShare(linked))
    const result = await loadInitial({ hash, storage: storageWith(JSON.stringify(saved)) })
    expect(result.state.layout).toEqual(demoAfterWs())
    expect(result.notice).toBe("This shared plan won't replace your saved plan until you change it.")
    expect(result.holdAutosave).toBe(true)
  })

  it('loads a link quietly when there is no saved plan to protect', async () => {
    const hash = shareHash(await encodeShare(linked))
    const result = await loadInitial({ hash, storage: storageWith(null) })
    expect(result.state.layout).toEqual(demoAfterWs())
    expect(result.notice).toBeNull()
    expect(result.holdAutosave).toBe(false)
  })

  it('loads the saved plan when there is no link', async () => {
    const result = await loadInitial({ hash: '', storage: storageWith(JSON.stringify(saved)) })
    expect(result.state).toEqual(toEditorState(saved))
    expect(result.state.units).toBe('in')
    expect(result.notice).toBeNull()
    expect(result.holdAutosave).toBe(false)
  })

  it('opens a room link before the saved plan, protecting the saved one', async () => {
    const hash = roomLinkHash({ name: 'Study', room: { width: 300, depth: 280 } })
    const result = await loadInitial({ hash, storage: storageWith(JSON.stringify(saved)) })
    expect(result.state.layout.name).toBe('Study')
    expect(result.notice).toBe("This shared plan won't replace your saved plan until you change it.")
    expect(result.holdAutosave).toBe(true)
    expect(result.firstVisit).toBe(false)
  })

  it('opens a compressed room link and counts it as a plan link', async () => {
    const hash = await zippedRoomLinkHash({ name: 'Zipped', room: { width: 300, depth: 280 } })
    const result = await loadInitial({ hash, storage: storageWith(null) })
    expect(result.state.layout.name).toBe('Zipped')
    expect(hasPlanLink(hash)).toBe(true)
    const broken = await loadInitial({ hash: '#z=AAAA', storage: storageWith(JSON.stringify(saved)) })
    expect(broken.notice).toBe("This room link couldn't be opened (the link is cut off or garbled), so your last saved plan is shown.")
  })

  it('names what is wrong with a broken room link', async () => {
    const hash = roomLinkHash({ room: { width: 300, depth: 280 }, items: [{ kind: 'piano', x: 1, y: 1 }] })
    const result = await loadInitial({ hash, storage: storageWith(JSON.stringify(saved)) })
    expect(result.state.layout).toEqual(demoBeforeWs())
    expect(result.notice).toBe("This room link couldn't be opened (items[0]: unknown kind 'piano'), so your last saved plan is shown.")
  })

  it('falls back to the saved plan with a notice when the link is broken', async () => {
    const result = await loadInitial({ hash: '#s=garbage', storage: storageWith(JSON.stringify(saved)) })
    expect(result.state.layout).toEqual(demoBeforeWs())
    expect(result.notice).toBe("This link couldn't be opened, so your last saved plan is shown.")
    expect(result.holdAutosave).toBe(false)
  })

  it('falls back to a blank room with a notice when nothing valid exists', async () => {
    const result = await loadInitial({ hash: '#s=garbage', storage: storageWith(null) })
    expect(result.state).toEqual(initialEditorState())
    expect(result.notice).toBe("This link couldn't be opened, so a blank room is shown.")
  })

  it('says when a link is from a newer version', async () => {
    const hash = shareHash(await encodeShare({ ...linked, version: SCHEMA_VERSION + 1 }))
    const withSaved = await loadInitial({ hash, storage: storageWith(JSON.stringify(saved)) })
    expect(withSaved.notice).toBe('This link was made with a newer version of Desk Planner, so your last saved plan is shown.')
    const blank = await loadInitial({ hash, storage: storageWith(null) })
    expect(blank.notice).toBe('This link was made with a newer version of Desk Planner, so a blank room is shown.')
  })

  it('keeps a saved plan from a newer version instead of overwriting it', async () => {
    const result = await loadInitial({ hash: '', storage: storageWith(JSON.stringify({ ...saved, version: SCHEMA_VERSION + 1 })) })
    expect(result.state).toEqual(initialEditorState())
    expect(result.notice).toBe('Your saved plan was made with a newer version of Desk Planner, so a blank room is shown.')
    expect(result.holdAutosave).toBe(true)
    expect(result.firstVisit).toBe(false)
    const hash = shareHash(await encodeShare(linked))
    const viaLink = await loadInitial({ hash, storage: storageWith(JSON.stringify({ ...saved, version: SCHEMA_VERSION + 1 })) })
    expect(viaLink.holdAutosave).toBe(true)
  })

  it('ignores a saved plan that is invalid, with a notice', async () => {
    for (const value of ['{not json', JSON.stringify({ ...saved, layout: { ...saved.layout, room: null } })]) {
      const result = await loadInitial({ hash: '', storage: storageWith(value) })
      expect(result.state).toEqual(initialEditorState())
      expect(result.notice).toBe("Your saved plan couldn't be read, so a blank room is shown.")
    }
  })

  it('starts blank and quietly when storage itself throws', async () => {
    const storage = {
      getItem: () => {
        throw new Error('SecurityError')
      },
    }
    const result = await loadInitial({ hash: '', storage })
    expect(result.state).toEqual(initialEditorState())
    expect(result.notice).toBeNull()
  })

  it('calls it a first visit only when there is no link and nothing saved', async () => {
    const link = shareHash(await encodeShare(linked))
    expect((await loadInitial({ hash: '', storage: storageWith(null) })).firstVisit).toBe(true)
    expect((await loadInitial({ hash: '', storage: storageWith(JSON.stringify(saved)) })).firstVisit).toBe(false)
    expect((await loadInitial({ hash: link, storage: storageWith(null) })).firstVisit).toBe(false)
    expect((await loadInitial({ hash: '#s=!!!', storage: storageWith(null) })).firstVisit).toBe(false)
    expect((await loadInitial({ hash: '', storage: storageWith('{"not":"a plan"}') })).firstVisit).toBe(false)
  })
})

describe('plan files', () => {
  it('names files from the layout name', () => {
    expect(fileName('Blank room', 'json')).toBe('blank-room.json')
    expect(fileName('  My Room: v2! ', 'svg')).toBe('my-room-v2.svg')
    expect(fileName('???', 'png')).toBe('desk-plan.png')
  })

  it('reads a saved file and rejects anything else', () => {
    expect(parseFile(JSON.stringify(saved))).toEqual({ ok: true, state: saved })
    expect(parseFile('hello')).toEqual({ ok: false, reason: 'unreadable' })
    expect(parseFile('{"name":"package"}')).toEqual({ ok: false, reason: 'invalid' })
  })
})
