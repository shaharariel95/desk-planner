import type { z } from 'zod'
import { MONITORS } from '../../data/monitors'
import { colourFrom } from '../colour'
import { SPEC_FIELDS, type SpecEntry } from './roomSpec'

type Path = PropertyKey[]
type Issue = z.core.$ZodIssue

export interface SpecProblem {
  path: Path
  text: string
}

const MAX_LISTED = 10
const LISTS = ['doors', 'windows', 'doorways', 'patios', 'features', 'items', 'desks'] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function valueAt(input: unknown, path: Path): unknown {
  return path.reduce<unknown>((value, key) => (typeof value === 'object' && value !== null ? (value as Record<PropertyKey, unknown>)[key] : undefined), input)
}

export function pathText(path: Path): string {
  return path.map((p, i) => (typeof p === 'number' ? `[${p}]` : `${i === 0 ? '' : '.'}${String(p)}`)).join('')
}

/** For a value that may take several forms, the problems of the form it is closest to. */
function closest(issue: Issue, value: unknown): Issue[] | null {
  if (issue.code !== 'invalid_union') {
    return null
  }
  const missing = (issues: Issue[]): number => issues.filter((i) => valueAt(value, i.path.slice(0, 1)) === undefined).length
  const forms = issue.errors.filter((issues) => issues.length > 0 && issues.every((i) => i.path.length > 0))
  return forms.toSorted((a, b) => missing(a) - missing(b))[0] ?? null
}

export function schemaProblems(issues: Issue[], input: unknown): SpecProblem[] {
  return issues.flatMap((issue) => {
    const value = valueAt(input, issue.path)
    const inner = value === undefined ? null : closest(issue, value)
    if (inner) {
      return schemaProblems(inner, value).map((p) => ({ ...p, path: [...issue.path, ...p.path] }))
    }
    return [{ path: issue.path, text: issue.message }]
  })
}

/** The input without the values that have problems, so the rest of it can still be checked. */
export function withoutProblems(input: unknown, problems: SpecProblem[]): unknown {
  const rest = structuredClone(input)
  for (const { path } of problems) {
    // Inside an entry, a bad list value takes its whole list with it: `desks[0].monitors[1]` drops `monitors`.
    const field = path.length > 3 && typeof path.at(-1) === 'number' ? path.slice(0, -1) : path
    const parent = valueAt(rest, field.slice(0, -1))
    const key = String(field.at(-1))
    if (isRecord(parent) && !(LISTS as readonly string[]).includes(key)) {
      delete parent[key]
    }
  }
  return rest
}

export function listProblems(problems: string[]): string {
  if (problems.length === 1) {
    return problems[0]!
  }
  const more = problems.length - MAX_LISTED
  const listed = problems.slice(0, MAX_LISTED).map((p, i) => `${i + 1}) ${p}`)
  return `${problems.length} problems: ${listed.join('; ')}${more > 0 ? `; and ${more} more` : ''}`
}

const ITEM_WORDS: Record<string, string> = { width: 'w', depth: 'd', length: 'd', height: 'h' }
const DESK_WORDS: Record<string, string> = { w: 'width', d: 'depth', h: 'height', screens: 'monitors', pcs: 'computers' }
const WORDS: Record<string, string> = {
  offset: 'at',
  position: 'at',
  pos: 'at',
  type: 'kind',
  rotate: 'rotation',
  name: 'label',
  next_to: 'beside',
  nextTo: 'beside',
  furniture: 'items',
  walls: 'corners',
  inches: 'size',
  diagonal: 'size',
}

/** Single-letter edits (add, drop, change) that turn one word into the other. */
function edits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)))
    }
    row = next
  }
  return row[b.length]!
}

function meant(field: string, entry: SpecEntry): string | null {
  const known = SPEC_FIELDS[entry]
  const own = { items: ITEM_WORDS, desks: DESK_WORDS }[entry as string]
  const word = own?.[field] ?? WORDS[field]
  if (word && known.includes(word)) {
    return word
  }
  if (field.length < 4) {
    return null
  }
  return known.find((k) => k.length > 2 && edits(field.toLowerCase(), k) <= 2) ?? null
}

function unknownFields(value: unknown, entry: SpecEntry, where: string): string[] {
  if (!isRecord(value)) {
    return []
  }
  return Object.keys(value)
    .filter((field) => !SPEC_FIELDS[entry].includes(field))
    .map((field) => {
      const word = meant(field, entry)
      return `${where && `${where}: `}'${field}' isn't a field${word ? `; did you mean '${word}'?` : ''}`
    })
}

function monitorNotes(monitor: unknown, where: string): string[] {
  const model = isRecord(monitor) ? monitor.model : monitor
  const unknown = typeof model === 'string' && !MONITORS.some((m) => m.id === model)
  const size = isRecord(monitor) && typeof monitor.size === 'number' ? monitor.size : 24
  const note = unknown ? [`${where}: '${model}' isn't in the catalogue, so a plain ${size}-inch one is used`] : []
  return [...unknownFields(monitor, 'monitor', where), ...note]
}

function colourNotes(value: unknown, fields: string[], where: string): string[] {
  if (!isRecord(value)) {
    return []
  }
  return fields.flatMap((field) => {
    const text = value[field]
    return typeof text === 'string' && colourFrom(text) === null ? [`${where}.${field}: '${text}' isn't a colour name it knows or a hex code like 4a6fa5`] : []
  })
}

/** What an accepted spec says that the app doesn't use, so its author can tell it had no effect. */
export function ignoredParts(input: unknown): string[] {
  if (!isRecord(input)) {
    return []
  }
  const notes = [...unknownFields(input, 'spec', ''), ...unknownFields(input.room, 'room', 'room'), ...colourNotes(input.room, ['floor', 'walls'], 'room')]
  for (const list of LISTS) {
    const entries = Array.isArray(input[list]) ? (input[list] as unknown[]) : []
    entries.forEach((entry, i) => {
      const kind = list === 'items' && isRecord(entry) ? ` (${String(entry.kind)})` : ''
      notes.push(...unknownFields(entry, list, `${list}[${i}]${kind}`))
      if (list === 'items' || list === 'desks') {
        notes.push(...colourNotes(entry, ['color'], `${list}[${i}]`))
      }
      if (list === 'desks' && isRecord(entry)) {
        const monitors = Array.isArray(entry.monitors) ? entry.monitors : []
        notes.push(...monitors.flatMap((m, j) => monitorNotes(m, `desks[${i}].monitors[${j}]`)))
        notes.push(...unknownFields(entry.standing, 'standing', `desks[${i}].standing`))
      }
    })
  }
  return notes
}
