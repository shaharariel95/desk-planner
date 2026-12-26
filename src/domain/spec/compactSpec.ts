import { shortCodes, type ShortCodes } from './shortCodes'

const OPENINGS: Record<string, string> = { door: 'doors', window: 'windows', doorway: 'doorways', patio: 'patios' }
const FEATURES: ReadonlySet<string> = new Set(['socket', 'switch', 'radiator', 'pipe'])
/** Fields that stay text even when they look like a number. */
const TEXT_FIELDS: ReadonlySet<string> = new Set(['id', 'label', 'wall', 'beside', 'opposite', 'under', 'above', 'color', 'floor', 'walls'])
const LIST_FIELDS: ReadonlySet<string> = new Set(['monitors', 'computers', 'names'])
const NUMBER = /^-?\d+(\.\d+)?$/
const POINT = /^(-?\d+(?:\.\d+)?)x(-?\d+(?:\.\d+)?)$/

type Fields = Record<string, unknown>

const words = (text: string): string => text.trim().replaceAll('_', ' ')

function split(text: string, by: string): [string, string] {
  const at = text.indexOf(by)
  return at < 0 ? [text.trim(), ''] : [text.slice(0, at).trim(), text.slice(at + 1).trim()]
}

function scalar(text: string): string | number {
  return NUMBER.test(text) ? Number(text) : words(text)
}

function monitor(text: string): unknown {
  const [head = '', ...options] = text.split('~')
  const base = scalar(head)
  if (options.length === 0) {
    return base
  }
  const out: Fields = typeof base === 'number' ? { size: base } : { model: base }
  for (const option of options) {
    const angle = /^a(?:ngle)?(\d+)$/.exec(option)
    out[angle ? 'angle' : option] = angle ? Number(angle[1]) : true
  }
  return out
}

function valueOf(field: string, text: string): unknown {
  if (LIST_FIELDS.has(field)) {
    return text.split('+').map((part) => (field === 'monitors' ? monitor(part) : words(part)))
  }
  if (field === 'standing' || field === 'chair') {
    const range = /^(\d+)-(\d+)$/.exec(text)
    return range ? { lowest: Number(range[1]), highest: Number(range[2]) } : text !== 'no'
  }
  return TEXT_FIELDS.has(field) ? words(text) : scalar(text)
}

/** The first part of an entry: a wall and where along it (`left@100`), or a centre (`200x150`). */
function placeOf(text: string): Fields {
  const point = POINT.exec(text)
  if (point) {
    return { x: Number(point[1]), y: Number(point[2]) }
  }
  const [wall, at] = split(text, '@')
  const named = { wall: /^\d+$/.test(wall) ? `Wall ${wall}` : words(wall) }
  return at === '' ? named : { ...named, at: scalar(at) }
}

function fieldsOf(parts: string[], codes: ShortCodes, first: (text: string) => Fields): Fields {
  const out: Fields = {}
  parts.forEach((part, i) => {
    if (part.includes('=')) {
      const [name, text] = split(part, '=')
      const field = codes.field(name)
      out[field] = valueOf(field, codes.value(field, text))
    } else if (i === 0 && codes.field(part) !== 'standing') {
      Object.assign(out, first(part))
    } else if (part !== '') {
      out[codes.field(part)] = true
    }
  })
  return out
}

function sizeOrCorners(text: string): Fields {
  if (text.includes('+')) {
    return { corners: text.split('+').map((p) => p.split('x').map(Number)) }
  }
  const [width, depth, height] = text.split('x').map(Number)
  return { width, depth, ...(height === undefined ? {} : { height }) }
}

/** Between entries: `;`, a new line, or a `/` with a `kind:` after it, so a label may hold a `/`. */
const SEPARATOR = /[;\n]|\/+(?=[^/;,=:\n]+:|\s*$)/

function entriesOf(text: string): string[] {
  return text
    .split(SEPARATOR)
    .map((e) => e.trim())
    .filter((e) => e !== '')
}

/** The same short text, written so that it survives in a link. */
export function tidyCompact(text: string): string {
  return encodeURI(entriesOf(text).join('/').replace(/\s+/g, '_')).replaceAll('#', '%23')
}

/** Turns the short text of a `#c=` link, such as `room:400x300/bed:left@100`, into the JSON room spec it stands for. */
export function parseCompact(text: string): Fields {
  const spec: Fields = {}
  const add = (list: string, entry: Fields): void => {
    spec[list] = [...((spec[list] as Fields[] | undefined) ?? []), entry]
  }
  const entries = entriesOf(text)
  const codes = shortCodes(entries)
  const place = (part: string): Fields => placeOf(codes.place(part))
  for (const entry of entries) {
    const [word, rest] = split(entry, ':')
    const head = codes.entry(word)
    const parts = rest === '' ? [] : rest.split(',').map((p) => p.trim())
    if (head === 'name' || head === 'units') {
      spec[head] = words(rest)
    } else if (head === 'room') {
      spec.room = fieldsOf(parts, codes, sizeOrCorners)
    } else if (head === 'desk') {
      add('desks', fieldsOf(parts, codes, place))
    } else if (OPENINGS[head]) {
      add(OPENINGS[head], fieldsOf(parts, codes, place))
    } else if (FEATURES.has(head)) {
      add('features', { kind: head, ...fieldsOf(parts, codes, place) })
    } else {
      add('items', { kind: words(head), ...fieldsOf(parts, codes, place) })
    }
  }
  return spec
}
