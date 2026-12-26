/** Short words for the entries of short text, for tools that refuse long addresses. */
export const ENTRY_CODES: Readonly<Record<string, string>> = {
  r: 'room',
  d: 'door',
  w: 'window',
  dk: 'desk',
  bs: 'bed-single',
  bd: 'bed-double',
  bq: 'bed-queen',
  bk: 'bed-king',
  wa: 'wardrobe',
  du: 'drawer-unit',
  bo: 'bookshelf',
  ns: 'nightstand',
  ff: 'floor-fan',
  ac: 'armchair',
  sf: 'sofa',
  tb: 'table',
  rt: 'round-table',
  dc: 'dining-chair',
  ct: 'coffee-table',
  fl: 'floor-lamp',
  pl: 'plant',
  rg: 'rug',
  pc: 'picture',
  ws: 'wall-shelf',
  cr: 'coat-rack',
}

export const FIELD_CODES: Readonly<Record<string, string>> = {
  c: 'color',
  r: 'rotation',
  b: 'beside',
  s: 'side',
  u: 'under',
  m: 'monitors',
  p: 'computers',
  mt: 'material',
  st: 'standing',
  sw: 'swing',
  hg: 'hinge',
}

const WALLS: Readonly<Record<string, string>> = { b: 'back', r: 'right', f: 'front', l: 'left' }
const ANCHORS: Readonly<Record<string, string>> = { s: 'start', c: 'center', e: 'end' }
const REFS: ReadonlySet<string> = new Set(['beside', 'opposite', 'under', 'above'])
const WALL_CODE = /^([brfl])@?(\d+(?:\.\d+)?|[sce])?$/

const meaning = (codes: Readonly<Record<string, string>>, text: string): string => (Object.hasOwn(codes, text) ? codes[text]! : text)

export interface ShortCodes {
  entry: (head: string) => string
  field: (name: string) => string
  value: (field: string, text: string) => string
  place: (text: string) => string
}

/** Reads the codes in one room. Its own ids and wall names win over a code spelled the same. */
export function shortCodes(entries: readonly string[]): ShortCodes {
  const own = new Set(entries.flatMap((e) => [...e.matchAll(/[:,]\s*(?:id|names)\s*=([^,]*)/g)].flatMap((m) => m[1]!.split('+').map((n) => n.trim()))))
  return {
    entry: (head) => meaning(ENTRY_CODES, head),
    field: (name) => meaning(FIELD_CODES, name),
    value: (field, text) => {
      if (field === 'side') {
        return text === 'l' || text === 'r' ? WALLS[text]! : text
      }
      return REFS.has(field) && !own.has(text) ? meaning(ENTRY_CODES, text) : text
    },
    place: (text) => {
      const [wall = '', at] = text.split('@')
      const code = own.has(wall) ? null : WALL_CODE.exec(text)
      const name = own.has(wall) ? wall : meaning(WALLS, code?.[1] ?? wall)
      const along = code ? code[2] : at
      return along === undefined ? name : `${name}@${meaning(ANCHORS, along)}`
    },
  }
}
