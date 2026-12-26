import { defaultPerson, defaultPower } from '../data/workstation'
import { parsePersisted, SCHEMA_VERSION, type PersistedState } from '../domain/schema'
import { expandSpec } from '../domain/spec/expandSpec'

import { decodeShare, ROOM_HASH_PREFIX, ROOM_ZIP_PREFIX, roomSpecFromHash, roomZipFromHash, tokenFromHash, unzipText, zipText } from './shareLink'

/** `ignored` lists what the spec says that had no effect. */
export type RoomLinkResult = { ok: true; state: PersistedState; ignored: string[] } | { ok: false; reason: string }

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
  } catch {
    return GARBLED
  }
  return roomFromJson(json)
}

export async function decodeZippedRoomLink(token: string): Promise<RoomLinkResult> {
  const json = await unzipText(token)
  return json === null ? GARBLED : roomFromJson(json)
}

async function openShareLink(token: string): Promise<RoomLinkResult> {
  const shared = await decodeShare(token)
  if (shared.ok) {
    return { ok: true, state: shared.state, ignored: [] }
  }
  return shared.reason === 'newer-version' ? { ok: false, reason: 'the link was made with a newer version of Desk Planner' } : GARBLED
}

/** A room someone pasted from an AI chat: the spec, perhaps in a ```json block among other text, or a whole room or share link. */
export async function readPastedRoom(text: string): Promise<RoomLinkResult> {
  const trimmed = text.trim()
  if (trimmed === '') {
    return { ok: false, reason: 'paste a room spec or a room link first' }
  }
  const hash = /#[rzs]=\S+/.exec(trimmed)?.[0]
  if (hash) {
    const shared = tokenFromHash(hash)
    if (shared !== null) {
      return openShareLink(shared)
    }
    const zipped = roomZipFromHash(hash)
    return zipped === null ? decodeRoomLink(roomSpecFromHash(hash)!) : decodeZippedRoomLink(zipped)
  }
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(trimmed)?.[1]
  return roomFromJson(fenced ?? trimmed)
}

function roomFromJson(json: string): RoomLinkResult {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, reason: "the spec isn't valid JSON" }
  }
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
  return { ok: true, state: parsed.state, ignored: expanded.ignored }
}
