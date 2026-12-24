import { parsePersisted, type ParseResult, type PersistedState } from '../domain/schema'

export type ShareResult = ParseResult | { ok: false; reason: 'unreadable' }

const HASH_PREFIX = '#s='
const TOKEN = /^[A-Za-z0-9_-]+$/

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Response(bytes).body!.pipeThrough(transform)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(token: string): Uint8Array<ArrayBuffer> {
  const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

/** Text deflated and written in URL-safe base64, as share links and compressed room links carry it. */
export async function zipText(text: string): Promise<string> {
  return toBase64Url(await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw')))
}

/** The text in a `zipText` token, or null when it isn't one. */
export async function unzipText(token: string): Promise<string | null> {
  if (!TOKEN.test(token)) {
    return null
  }
  try {
    const bytes = await pipe(fromBase64Url(token), new DecompressionStream('deflate-raw'))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

export async function encodeShare(state: PersistedState): Promise<string> {
  return zipText(JSON.stringify(state))
}

export async function decodeShare(token: string): Promise<ShareResult> {
  const text = await unzipText(token)
  if (text === null) {
    return { ok: false, reason: 'unreadable' }
  }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
  return parsePersisted(data)
}

export function shareHash(token: string): string {
  return HASH_PREFIX + token
}

export const ROOM_HASH_PREFIX = '#r='

/** The spec text of a room link, which `roomLink` decodes when it is loaded. */
export function roomSpecFromHash(hash: string): string | null {
  if (!hash.startsWith(ROOM_HASH_PREFIX) || hash.length === ROOM_HASH_PREFIX.length) {
    return null
  }
  return hash.slice(ROOM_HASH_PREFIX.length)
}

export const ROOM_ZIP_PREFIX = '#z='

/** The token of a compressed room link: the same spec as `#r=`, deflated, for agents that can run code. */
export function roomZipFromHash(hash: string): string | null {
  if (!hash.startsWith(ROOM_ZIP_PREFIX) || hash.length === ROOM_ZIP_PREFIX.length) {
    return null
  }
  return hash.slice(ROOM_ZIP_PREFIX.length)
}

export function tokenFromHash(hash: string): string | null {
  if (!hash.startsWith(HASH_PREFIX) || hash.length === HASH_PREFIX.length) {
    return null
  }
  return hash.slice(HASH_PREFIX.length)
}
