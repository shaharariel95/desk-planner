import type { Layout } from '../domain/model'
import { parsePersisted, type ParseResult, type PersistedState } from '../domain/schema'
import type { EditorState } from './actions'
import { brokenRoomForAi, ignoredForAi, ignoredNotice } from './aiProblem'
import { initialEditorState } from './reducer'
import { decodeShare, roomSpecFromHash, roomZipFromHash, tokenFromHash } from './shareLink'

export const STORAGE_KEY = 'desk-planner:v1'
export const AUTOSAVE_MS = 500

export const STORAGE_FAILED_NOTICE = "Changes can't be saved in this browser, so copy a share link to keep them."

export interface InitialLoad {
  state: EditorState
  notice: string | null
  /** When an AI's room link has something wrong with it, the text to give back to the AI. */
  problemForAi: string | null
  /** The room as the AI last sent it, when the plan started as one. */
  aiRoom: Layout | null
  holdAutosave: boolean
  firstVisit: boolean
}

export function toEditorState(p: PersistedState): EditorState {
  return { ...initialEditorState(), units: p.units, layout: p.layout, compare: p.compare, person: p.person, power: p.power }
}

export function parseFile(text: string): ParseResult | { ok: false; reason: 'unreadable' } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
  return parsePersisted(data)
}

export function fileName(layoutName: string, ext: string): string {
  const slug = layoutName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'desk-plan'}.${ext}`
}

type Saved = { kind: 'none' } | { kind: 'invalid' } | { kind: 'newer-version' } | { kind: 'ok'; state: EditorState }

function readSaved(storage: Pick<Storage, 'getItem'>): Saved {
  let text: string | null
  try {
    text = storage.getItem(STORAGE_KEY)
  } catch {
    return { kind: 'none' }
  }
  if (text === null) {
    return { kind: 'none' }
  }
  const parsed = parseFile(text)
  if (!parsed.ok) {
    return { kind: parsed.reason === 'newer-version' ? 'newer-version' : 'invalid' }
  }
  return { kind: 'ok', state: toEditorState(parsed.state) }
}

/** What the AI last sent, saved beside the plan so "Copy for AI" can say what the person changed since. */
export const AI_ROOM_KEY = 'desk-planner:ai-room'

function readAiRoom(storage: Pick<Storage, 'getItem'>): Layout | null {
  const parsed = parseFile(storage.getItem(AI_ROOM_KEY) ?? '')
  return parsed.ok ? parsed.state.layout : null
}

type Linked = { ok: true; state: PersistedState; fromAi: boolean; ignored: string[] } | { ok: false; problem: string; forAi: string | null }

async function openLink(hash: string): Promise<Linked | null> {
  const token = tokenFromHash(hash)
  if (token !== null) {
    const shared = await decodeShare(token)
    if (shared.ok) {
      return { ...shared, fromAi: false, ignored: [] }
    }
    const problem = shared.reason === 'newer-version' ? 'This link was made with a newer version of Desk Planner' : "This link couldn't be opened"
    return { ok: false, problem, forAi: null }
  }
  const spec = roomSpecFromHash(hash)
  const zipped = roomZipFromHash(hash)
  if (spec !== null || zipped !== null) {
    const { decodeRoomLink, decodeZippedRoomLink } = await import('./roomLink')
    const room = spec !== null ? decodeRoomLink(spec) : await decodeZippedRoomLink(zipped!)
    if (room.ok) {
      return { ...room, fromAi: true }
    }
    return { ok: false, problem: `This room link couldn't be opened (${room.reason})`, forAi: brokenRoomForAi(room.reason) }
  }
  return null
}

/** Whether the address carries a plan, as a share link or a room link. */
export function hasPlanLink(hash: string): boolean {
  return tokenFromHash(hash) !== null || roomSpecFromHash(hash) !== null || roomZipFromHash(hash) !== null
}

export async function loadInitial(env: { hash: string; storage: Pick<Storage, 'getItem'> }): Promise<InitialLoad> {
  const linked = await openLink(env.hash)
  const saved = readSaved(env.storage)
  let linkProblem: string | null = null
  let problemForAi: string | null = null
  if (linked) {
    if (linked.ok) {
      const protect = saved.kind === 'ok' || saved.kind === 'newer-version'
      const notices = [ignoredNotice(linked.ignored), protect ? "This shared plan won't replace your saved plan until you change it." : null].filter((n) => n !== null)
      return {
        state: toEditorState(linked.state),
        notice: notices.length === 0 ? null : notices.join(' '),
        problemForAi: linked.ignored.length === 0 ? null : ignoredForAi(linked.ignored),
        aiRoom: linked.fromAi ? linked.state.layout : null,
        holdAutosave: protect,
        firstVisit: false,
      }
    }
    linkProblem = linked.problem
    problemForAi = linked.forAi
  }
  if (saved.kind === 'ok') {
    const notice = linkProblem && `${linkProblem}, so your last saved plan is shown.`
    return { state: saved.state, notice, problemForAi, aiRoom: readAiRoom(env.storage), holdAutosave: false, firstVisit: false }
  }
  let notice: string | null = null
  if (linkProblem) {
    notice = `${linkProblem}, so a blank room is shown.`
  } else if (saved.kind === 'newer-version') {
    notice = 'Your saved plan was made with a newer version of Desk Planner, so a blank room is shown.'
  } else if (saved.kind === 'invalid') {
    notice = "Your saved plan couldn't be read, so a blank room is shown."
  }
  const holdAutosave = saved.kind === 'newer-version'
  return { state: initialEditorState(), notice, problemForAi, aiRoom: null, holdAutosave, firstVisit: linked === null && saved.kind === 'none' }
}
