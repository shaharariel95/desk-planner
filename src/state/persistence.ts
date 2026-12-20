import { parsePersisted, type ParseResult, type PersistedState } from '../domain/schema'
import type { EditorState } from './actions'
import { initialEditorState } from './reducer'
import { decodeShare, tokenFromHash } from './shareLink'

export const STORAGE_KEY = 'desk-planner:v1'
export const AUTOSAVE_MS = 500

export const STORAGE_FAILED_NOTICE = "Changes can't be saved in this browser, so copy a share link to keep them."

export interface InitialLoad {
  state: EditorState
  notice: string | null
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

export async function loadInitial(env: { hash: string; storage: Pick<Storage, 'getItem'> }): Promise<InitialLoad> {
  const token = tokenFromHash(env.hash)
  const saved = readSaved(env.storage)
  let linkProblem: string | null = null
  if (token !== null) {
    const shared = await decodeShare(token)
    if (shared.ok) {
      const protect = saved.kind === 'ok' || saved.kind === 'newer-version'
      const notice = protect ? "This shared plan won't replace your saved plan until you change it." : null
      return { state: toEditorState(shared.state), notice, holdAutosave: protect, firstVisit: false }
    }
    linkProblem =
      shared.reason === 'newer-version' ? 'This link was made with a newer version of Desk Planner' : "This link couldn't be opened"
  }
  if (saved.kind === 'ok') {
    return { state: saved.state, notice: linkProblem && `${linkProblem}, so your last saved plan is shown.`, holdAutosave: false, firstVisit: false }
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
  return { state: initialEditorState(), notice, holdAutosave, firstVisit: token === null && saved.kind === 'none' }
}
