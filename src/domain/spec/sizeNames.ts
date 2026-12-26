import { SPEC_FIELDS, type SpecEntry } from './roomSpec'

const PAIRS = [['w', 'width'], ['d', 'depth'], ['h', 'height']] as const
const LISTS = ['items', 'desks', 'doors', 'windows', 'doorways', 'patios', 'features'] as const satisfies SpecEntry[]

type Fields = Record<string, unknown>

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function renamed(value: unknown, entry: SpecEntry): unknown {
  if (!isFields(value)) {
    return value
  }
  const known = SPEC_FIELDS[entry]
  const out = { ...value }
  for (const [short, long] of PAIRS) {
    const [from, to] = known.includes(long) ? [short, long] : [long, short]
    if (known.includes(to) && from in out && !(to in out)) {
      out[to] = out[from]
      delete out[from]
    }
  }
  return out
}

/** Lets `w` and `width`, `d` and `depth`, `h` and `height` mean the same thing in every part of a spec. */
export function withSizeNames(input: unknown): unknown {
  if (!isFields(input)) {
    return input
  }
  const out: Fields = { ...input }
  if ('room' in out) {
    out.room = renamed(out.room, 'room')
  }
  for (const list of LISTS) {
    const entries = out[list]
    if (Array.isArray(entries)) {
      out[list] = entries.map((e: unknown) => renamed(e, list))
    }
  }
  return out
}
