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

export async function encodeShare(state: PersistedState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(state))
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
}

export async function decodeShare(token: string): Promise<ShareResult> {
  if (!TOKEN.test(token)) {
    return { ok: false, reason: 'unreadable' }
  }
  let data: unknown
  try {
    const bytes = await pipe(fromBase64Url(token), new DecompressionStream('deflate-raw'))
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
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

export function tokenFromHash(hash: string): string | null {
  if (!hash.startsWith(HASH_PREFIX) || hash.length === HASH_PREFIX.length) {
    return null
  }
  return hash.slice(HASH_PREFIX.length)
}
