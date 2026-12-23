import { defaultPerson, defaultPower } from '../data/workstation'
import { parsePersisted, SCHEMA_VERSION, type PersistedState } from '../domain/schema'
import { expandSpec } from '../domain/spec/expandSpec'

import { ROOM_HASH_PREFIX } from './shareLink'

export type RoomLinkResult = { ok: true; state: PersistedState } | { ok: false; reason: string }

/** A room link: the short room spec as plain JSON, so an AI can write one without any tools. */
export function roomLinkHash(spec: unknown): string {
  return ROOM_HASH_PREFIX + encodeURIComponent(JSON.stringify(spec))
}

export function decodeRoomLink(text: string): RoomLinkResult {
  let json: string
  try {
    json = decodeURIComponent(text)
  } catch {
    return { ok: false, reason: 'the link is cut off or garbled' }
  }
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
  return { ok: true, state: parsed.state }
}
