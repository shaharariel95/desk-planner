import { defaultPerson, defaultPower } from '../data/workstation'
import { parsePersisted, SCHEMA_VERSION, type PersistedState } from '../domain/schema'
import { parseCompact } from '../domain/spec/compactSpec'
import { expandSpec } from '../domain/spec/expandSpec'
import { decodeShare, ROOM_HASH_PREFIX, ROOM_ZIP_PREFIX, tokenFromHash, unzipText, zipText } from './shareLink'

/** `ignored` lists what the spec says that had no effect, and `assumed` the defaults used for what it left out. */
export type RoomLinkResult = { ok: true; state: PersistedState; ignored: string[]; assumed: string[] } | { ok: false; reason: string }

const GARBLED: RoomLinkResult = { ok: false, reason: 'the link is cut off or garbled' }

/** A room link: the short room spec as plain JSON, so an AI can write one without any tools. */
export function roomLinkHash(spec: unknown): string {
  return ROOM_HASH_PREFIX + encodeURIComponent(JSON.stringify(spec))
}

export async function zippedRoomLinkHash(spec: unknown): Promise<string> {
  return ROOM_ZIP_PREFIX + (await zipText(JSON.stringify(spec)))
}

export function decodeRoomLink(text: string): RoomLinkResult {
  let json: string
  try {
    json = decodeURIComponent(text)
    if (json.startsWith('%7B')) {
      json = decodeURIComponent(json)
    }
  } catch {
    return GARBLED
  }
  return roomFromJson(json)
}

export async function decodeZippedRoomLink(token: string): Promise<RoomLinkResult> {
  const json = await unzipText(token)
  return json === null ? GARBLED : roomFromJson(json)
}

/** Short text out of an address, also when a tool encoded it twice. Throws a URIError when it is garbled. */
export function decodeShortText(text: string): string {
  const once = decodeURIComponent(text)
  return /%[0-9a-f]{2}/i.test(once) ? decodeURIComponent(once) : once
}

function decodeShortRoomLink(text: string): RoomLinkResult {
  try {
    return roomFromSpec(parseCompact(decodeShortText(text)))
  } catch (e) {
    if (e instanceof URIError) {
      return GARBLED
    }
    throw e
  }
}

/** Opens a hash that `hasRoomSpec` accepts. */
export async function openRoomHash(hash: string): Promise<RoomLinkResult> {
  const body = hash.slice(3)
  if (hash.startsWith(ROOM_ZIP_PREFIX)) {
    return decodeZippedRoomLink(body)
  }
  return hash.startsWith(ROOM_HASH_PREFIX) ? decodeRoomLink(body) : decodeShortRoomLink(body)
}

async function openShareLink(token: string): Promise<RoomLinkResult> {
  const shared = await decodeShare(token)
  if (shared.ok) {
    return { ok: true, state: shared.state, ignored: [], assumed: [] }
  }
  return shared.reason === 'newer-version' ? { ok: false, reason: 'the link was made with a newer version of Desk Planner' } : GARBLED
}

/** A room someone pasted from an AI chat: the spec, perhaps in a ```json block among other text, or a whole room or share link. */
export async function readPastedRoom(text: string): Promise<RoomLinkResult> {
  const trimmed = text.trim()
  if (trimmed === '') {
    return { ok: false, reason: 'paste a room spec or a room link first' }
  }
  // A link copied out of Markdown or a sentence can bring the character after it along.
  const hash = /#[rzcs]=\S+/.exec(trimmed)?.[0].replace(/[)\]>"'`.,]+$/, '')
  if (hash) {
    const shared = tokenFromHash(hash)
    return shared === null ? openRoomHash(hash) : openShareLink(shared)
  }
  const body = /```(?:json|[a-z]*\n)?\s*([\s\S]*?)```/.exec(trimmed)?.[1]?.trim() ?? trimmed
  if (/^[a-z_-]+:/i.test(body) && /(^|[;/\n])\s*(?:room|r):/.test(body)) {
    return roomFromSpec(parseCompact(body))
  }
  return roomFromJson(body)
}

function roomFromJson(json: string): RoomLinkResult {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, reason: "the spec isn't valid JSON" }
  }
  return roomFromSpec(data)
}

function roomFromSpec(data: unknown): RoomLinkResult {
  const expanded = expandSpec(data)
  if (!expanded.ok) {
    return { ok: false, reason: expanded.error }
  }
  const units = typeof data === 'object' && data !== null && (data as { units?: unknown }).units === 'in' ? 'in' : 'cm'
  const state = { version: SCHEMA_VERSION, units, layout: expanded.layout, compare: null, person: defaultPerson(), power: defaultPower() }
  const parsed = parsePersisted(state)
  if (!parsed.ok) {
    return { ok: false, reason: 'the room or something in it is larger than the app allows' }
  }
  return { ok: true, state: parsed.state, ignored: expanded.ignored, assumed: expanded.assumed }
}
