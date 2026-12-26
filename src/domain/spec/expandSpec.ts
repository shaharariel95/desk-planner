import { templateFor, wallItemZ } from '../../data/furniture'
import { CUSTOM_MONITOR, MONITORS } from '../../data/monitors'
import { COMPUTER_DEFAULTS, FEATURE_DEFAULTS, OPENING_DEFAULTS } from '../../data/wallThings'
import { defaultWorkstation } from '../../data/workstation'
import { colourFrom } from '../colour'
import { roomProblem } from '../geometry/polygon'
import { turnedBounds } from '../geometry/shape'
import type { Computer, FurnitureItem, FurnitureKind, Layout, Monitor, Opening, Room, Rotation, Vec2, Wall, WallFeature, Workstation } from '../model'
import { workstationSize } from '../workstation'
import { pointOnWall, rectRoom, roomWalls, wallBearing, wallFrame, type WallInfo } from '../walls'
import { kindFrom, roomSpecSchema, STANDING, toCentimetres, type RoomSpec, type SpecDesk, type SpecItem, type SpecMonitor, type SpecPlace } from './roomSpec'
import { assumedParts, DEFAULT_HEIGHT } from './assumedParts'
import { withSizeNames } from './sizeNames'
import { ignoredParts, listProblems, pathText, schemaProblems, withoutProblems } from './specProblems'

export type ExpandResult = { ok: true; layout: Layout; ignored: string[]; assumed: string[] } | { ok: false; error: string }

const ABOVE_GAP = 30
/** Width of a 16:9 panel per inch of diagonal, in cm. */
const CM_WIDE_PER_INCH = (2.54 * 16) / Math.hypot(16, 9)

class SpecError extends Error {}

/** A reference to something not placed yet; the entry waits for a later pass. */
class NotYet extends Error {
  readonly ref: string

  constructor(ref: string) {
    super(ref)
    this.ref = ref
  }
}

/** A reference to an entry that has a problem of its own, which is the one worth reporting. */
class Follows extends Error {}

function fail(message: string): never {
  throw new SpecError(message)
}

/** What is wrong with a spec, and which entries (`items[0]`) it leaves unplaced. */
class Problems {
  readonly texts: string[]
  readonly broken = new Set<string>()

  constructor(texts: string[] = []) {
    this.texts = texts
  }

  report(where: string, text: string): void {
    this.broken.add(where)
    this.texts.push(`${where}: ${text}`)
  }

  /** Runs one entry's placing, keeping its problem so the other entries still get checked. */
  attempt(where: string, run: () => void): void {
    if (this.broken.has(where)) {
      return
    }
    try {
      run()
    } catch (e) {
      if (!(e instanceof SpecError) && !(e instanceof Follows)) {
        throw e
      }
      this.broken.add(where)
      if (e instanceof SpecError) {
        this.texts.push(e.message)
      }
    }
  }
}

const round = (n: number): number => Math.round(n * 10) / 10

/** Something placed so far that later entries can refer to by id or kind. */
interface Placed {
  id: string
  kinds: string[]
  wall: Wall | null
  offset: number
  width: number
  top: number
  centre: Vec2
}

function slug(text: string): string {
  return text.trim().toLowerCase().replace(/[\s_]+/g, '-')
}

function shortName(name: string): string {
  return name.toLowerCase().replace(/ wall$/, '')
}

/** A colour under the model's key for it, or nothing: a name nobody knows is reported as ignored. */
function painted<K extends string>(key: K, text: string | undefined): { [P in K]?: string } {
  const colour = text === undefined ? null : colourFrom(text)
  return (colour === null ? {} : { [key]: colour }) as { [P in K]?: string }
}

function roomOf(spec: RoomSpec): Room {
  const height = spec.room.height ?? DEFAULT_HEIGHT
  const colours = { ...painted('floorColor', spec.room.floor), ...painted('wallColor', spec.room.walls) }
  if ('width' in spec.room) {
    return { ...rectRoom(spec.room.width, spec.room.depth, height), ...colours }
  }
  const { corners, names = [] } = spec.room
  return { corners: corners.map(([x, y], i) => ({ id: `c${i}`, name: names[i] ?? `Wall ${i + 1}`, x, y })), height, ...colours }
}

type WallFind = (text: string, where: string) => WallInfo

function wallFinder(room: Room): WallFind {
  const walls = roomWalls(room)
  return (text, where) => {
    const key = text.trim().toLowerCase()
    const found =
      walls.find((w) => w.id.toLowerCase() === key) ??
      walls.find((w) => w.name.toLowerCase() === key) ??
      walls.find((w) => shortName(w.name) === key) ??
      walls.find((w) => `wall ${w.index + 1}` === key)
    if (!found) {
      fail(`${where}: no wall '${text}' in this room (walls: ${walls.map((w) => shortName(w.name)).join(', ')})`)
    }
    return found
  }
}

function offsetAlong(at: SpecPlace['at'], length: number, width: number): number {
  if (typeof at === 'number') {
    return at
  }
  if (at === 'start') {
    return 0
  }
  if (at === 'end') {
    return length - width
  }
  return (length - width) / 2
}

/** Where a floor thing stands: its turn, and the top-left of its turned bounds, as the model stores it. */
interface Stand {
  wall: Wall | null
  offset: number
  rotation: Rotation
  at: Vec2
}

function againstWall(room: Room, wall: Wall, offset: number, gap: number, w: number, d: number): Stand {
  const { inward } = wallFrame(room, wall)
  const back = pointOnWall(room, wall, offset + w / 2)
  const centre = { x: back.x + inward.x * (gap + d / 2), y: back.y + inward.y * (gap + d / 2) }
  const rotation = wallBearing(room, wall)
  const b = turnedBounds(w, d, rotation)
  return { wall, offset, rotation, at: { x: round(centre.x - b.w / 2), y: round(centre.y - b.d / 2) } }
}

function opposite(room: Room, from: OnWall, ref: string, where: string): WallInfo {
  const own = wallFrame(room, from.wall).inward
  const facing = (w: WallInfo): number => w.inward.x * own.x + w.inward.y * own.y
  const best = roomWalls(room)
    .filter((w) => facing(w) < -0.5)
    .sort((a, b) => facing(a) - facing(b))[0]
  if (!best) {
    fail(`${where}: no wall faces the wall '${ref}' is on`)
  }
  return best
}

function along(w: WallInfo, p: Vec2): number {
  return (p.x - w.start.x) * w.dir.x + (p.y - w.start.y) * w.dir.y
}

/** What an entry can be called: its id and its kinds. Known for every entry before any is placed. */
interface Name {
  id: string
  kinds: string[]
}

function matching<T extends Name>(all: T[], ref: string): T[] {
  const byId = all.filter((q) => q.id === ref)
  if (byId.length > 0) {
    return byId
  }
  const key = slug(ref)
  const exact = all.filter((q) => q.kinds.includes(key))
  if (exact.length > 0) {
    return exact
  }
  const kind = kindFrom(ref)
  return kind ? all.filter((q) => q.kinds.includes(kind)) : []
}

type OnWall = Placed & { wall: Wall }

class Registry {
  private placed: Placed[] = []
  private readonly names: (Name & { where: string })[]
  private readonly broken: ReadonlySet<string>

  constructor(names: (Name & { where: string })[], broken: ReadonlySet<string>) {
    this.names = names
    this.broken = broken
  }

  /** The thing a ref names, which must stand or hang on a wall. */
  onWall(ref: string, where: string): OnWall {
    const found = this.find(ref, where)
    if (found.wall === null) {
      fail(`${where}: '${ref}' isn't against a wall`)
    }
    return { ...found, wall: found.wall }
  }

  add(p: Placed): void {
    this.placed.push(p)
  }

  find(ref: string, where: string): Placed {
    const named = matching(this.names, ref)
    if (named.length === 0) {
      fail(`${where}: nothing called '${ref}'`)
    }
    if (named.length > 1) {
      fail(`${where}: '${ref}' matches ${named.length} things; give them ids and use one`)
    }
    if (this.broken.has(named[0]!.where)) {
      throw new Follows()
    }
    const found = this.placed.find((q) => q.id === named[0]!.id)
    if (!found) {
      throw new NotYet(ref)
    }
    return found
  }
}

/** A floor thing's stand from its place: against a wall, beside, opposite or under something, or free by its centre. */
function standOf(room: Room, place: SpecPlace, w: number, d: number, registry: Registry, findWall: WallFind, where: string): Stand {
  const gap = place.gap ?? 0
  if (place.above) {
    fail(`${where}: only wall items go 'above'`)
  }
  if (place.wall) {
    const wall = findWall(place.wall, where)
    return againstWall(room, wall.id, offsetAlong(place.at, wall.length, w), gap, w, d)
  }
  if (place.beside) {
    const ref = registry.onWall(place.beside, where)
    return againstWall(room, ref.wall, besideOffset(ref, place, w), 0, w, d)
  }
  if (place.under) {
    const ref = registry.onWall(place.under, where)
    return againstWall(room, ref.wall, ref.offset + ref.width / 2 - w / 2, gap, w, d)
  }
  if (place.opposite) {
    const ref = registry.onWall(place.opposite, where)
    const wall = opposite(room, ref, place.opposite, where)
    return againstWall(room, wall.id, along(wall, ref.centre) - w / 2, gap, w, d)
  }
  if (place.x !== undefined && place.y !== undefined) {
    const rotation = (((Math.round(place.rotation ?? 0) % 360) + 360) % 360) as Rotation
    const b = turnedBounds(w, d, rotation)
    return { wall: null, offset: 0, rotation, at: { x: round(place.x - b.w / 2), y: round(place.y - b.d / 2) } }
  }
  fail(`${where}: say where it goes: wall, beside, opposite, under, or x and y`)
}

/** Left and right as you face the wall from inside the room, which is the way its offsets run. */
function besideOffset(ref: OnWall, place: SpecPlace, w: number): number {
  const gap = place.gap ?? 0
  return place.side === 'left' ? ref.offset - gap - w : ref.offset + ref.width + gap
}

function centreOf(stand: Stand, w: number, d: number): Vec2 {
  const b = turnedBounds(w, d, stand.rotation)
  return { x: stand.at.x + b.w / 2, y: stand.at.y + b.d / 2 }
}

function wallSpot(room: Room, place: SpecPlace, w: number, defaultZ: number, registry: Registry, findWall: WallFind, where: string) {
  if (place.wall) {
    const wall = findWall(place.wall, where)
    return { wall: wall.id, offset: offsetAlong(place.at, wall.length, w), z: place.z ?? defaultZ }
  }
  if (place.above) {
    const ref = registry.onWall(place.above, where)
    return { wall: ref.wall, offset: ref.offset + ref.width / 2 - w / 2, z: place.z ?? ref.top + (place.gap ?? ABOVE_GAP) }
  }
  if (place.beside) {
    const ref = registry.onWall(place.beside, where)
    return { wall: ref.wall, offset: besideOffset(ref, place, w), z: place.z ?? defaultZ }
  }
  if (place.opposite) {
    const ref = registry.onWall(place.opposite, where)
    const wall = opposite(room, ref, place.opposite, where)
    return { wall: wall.id, offset: along(wall, ref.centre) - w / 2, z: place.z ?? defaultZ }
  }
  fail(`${where}: a wall item needs a wall, or to go above, beside or opposite something`)
}

function family(kind: string): string[] {
  return kind.startsWith('bed-') ? [kind, 'bed'] : [kind]
}

function itemFrom(room: Room, spec: SpecItem, kind: FurnitureKind, name: Name, where: string, registry: Registry, findWall: WallFind): FurnitureItem {
  const t = templateFor(kind)
  const w = spec.w ?? t.w
  const d = spec.d ?? t.d
  const h = spec.h ?? t.h
  const base = { id: name.id, kind, label: spec.label ?? t.label, layer: t.layer, w, d, h, ...painted('color', spec.color) }
  if (t.layer === 'wall') {
    const spot = wallSpot(room, spec, w, wallItemZ(t), registry, findWall, where)
    const start = pointOnWall(room, spot.wall, spot.offset)
    const centre = pointOnWall(room, spot.wall, spot.offset + w / 2)
    registry.add({ ...name, wall: spot.wall, offset: spot.offset, width: w, top: spot.z + h, centre })
    return { ...base, x: round(start.x), y: round(start.y), rotation: 0, wall: spot }
  }
  const stand = standOf(room, spec, w, d, registry, findWall, where)
  registry.add({ ...name, wall: stand.wall, offset: stand.offset, width: w, top: h, centre: centreOf(stand, w, d) })
  return { ...base, x: stand.at.x, y: stand.at.y, rotation: stand.rotation }
}

function monitorFrom(m: SpecMonitor, index: number): Monitor {
  const base: Monitor = { id: `monitor-${index + 1}`, mount: 'stand', orientation: 'landscape' }
  const spec = typeof m === 'object' ? m : typeof m === 'number' ? { size: m } : { model: m }
  if (spec.arm) {
    base.mount = 'arm'
  }
  if (spec.portrait) {
    base.orientation = 'portrait'
  }
  const angle = Math.round(spec.angle ?? 0)
  if (angle > 0) {
    base.angle = angle
  }
  const model = spec.model ? MONITORS.find((x) => x.id === spec.model) : undefined
  if (model) {
    return { ...base, catalogueId: model.id }
  }
  const size = spec.size ?? CUSTOM_MONITOR.diagonalIn
  const near = MONITORS.find((x) => Math.abs(x.diagonalIn - size) < 0.5)
  if (near && !spec.model) {
    return { ...base, catalogueId: near.id }
  }
  const width = round(size * CM_WIDE_PER_INCH)
  return { ...base, custom: { ...CUSTOM_MONITOR, label: `${size}″ monitor`, diagonalIn: size, width, panelHeight: round((width * 9) / 16 + 2) } }
}

function computerFrom(kind: Computer['kind'], index: number): Computer {
  return { ...COMPUTER_DEFAULTS[kind], id: `computer-${index + 1}`, label: `Computer ${index + 1}` }
}

function standingRange(standing: Exclude<SpecDesk['standing'], false | undefined>, where: string): { min: number; max: number } {
  if (standing === true) {
    return { ...STANDING }
  }
  const range = { min: standing.lowest ?? STANDING.min, max: standing.highest ?? STANDING.max }
  if (range.min >= range.max) {
    fail(`${where}: the standing desk's lowest height (${range.min}) must be below its highest (${range.max})`)
  }
  return range
}

function deskFrom(room: Room, spec: SpecDesk, index: number, name: Name, registry: Registry, findWall: WallFind): Workstation {
  const where = `desks[${index}]`
  const base = defaultWorkstation(name.id, { x: 0, y: 0 })
  const width = spec.width ?? base.desk.width
  const depth = spec.depth ?? base.desk.depth
  const height = spec.standing ? standingRange(spec.standing, where) : (spec.height ?? (typeof base.desk.height === 'number' ? base.desk.height : 74))
  const ws: Workstation = {
    ...base,
    label: spec.label ?? (index === 0 ? 'Workstation' : `Workstation ${index + 1}`),
    desk: {
      ...base.desk,
      width,
      depth,
      height,
      material: spec.material ?? base.desk.material,
      ...painted('color', spec.color),
      legs: { ...base.desk.legs, type: spec.standing ? 'sitstand' : base.desk.legs.type, depth: Math.max(1, depth - 10) },
    },
    monitors: (spec.monitors ?? []).map(monitorFrom),
    computers: (spec.computers ?? []).map(computerFrom),
    chair: spec.chair === false ? null : base.chair,
  }
  const size = workstationSize(ws)
  const stand = standOf(room, spec, size.w, size.d, registry, findWall, where)
  ws.placement = { x: stand.at.x, y: stand.at.y, rotation: stand.rotation }
  const top = typeof height === 'number' ? height : height.min
  registry.add({ ...name, wall: stand.wall, offset: stand.offset, width: size.w, top, centre: centreOf(stand, size.w, size.d) })
  return ws
}

type OpeningList = { id?: string; wall: string; at?: SpecPlace['at'] }[] | undefined

const OPENING_FIELDS = [
  { field: 'doors', kind: 'door', name: 'door' },
  { field: 'windows', kind: 'window', name: 'window' },
  { field: 'doorways', kind: 'opening', name: 'doorway' },
  { field: 'patios', kind: 'patio', name: 'patio' },
] as const

function openingsOf(room: Room, spec: RoomSpec, names: Map<string, Name>, registry: Registry, findWall: WallFind, problems: Problems): Opening[] {
  const openings: Opening[] = []
  for (const { field, kind } of OPENING_FIELDS) {
    const list: OpeningList = spec[field]
    ;(list ?? []).forEach((entry, i) => {
      const where = `${field}[${i}]`
      problems.attempt(where, () => {
        const shape = { ...OPENING_DEFAULTS[kind], ...stripPlace(entry) } as Extract<Opening, { kind: typeof kind }>
        const wall = findWall(entry.wall, where)
        const offset = offsetAlong(entry.at, wall.length, shape.width)
        const own = names.get(where)!
        const top = 'sill' in shape ? shape.sill + shape.height : shape.height
        registry.add({ ...own, wall: wall.id, offset, width: shape.width, top, centre: pointOnWall(room, wall.id, offset + shape.width / 2) })
        openings.push({ ...shape, kind, id: own.id, wall: wall.id, offset } as Opening)
      })
    })
  }
  return openings
}

/** Every entry's id, given or made up as kind-n in spec order, and the kinds it answers to. */
function namesOf(spec: RoomSpec, problems: Problems): Map<string, Name> {
  const names = new Map<string, Name>()
  const used = new Set<string>()
  const pending: { where: string; base: string; kinds: string[] }[] = []
  const claim = (where: string, id: string | undefined, base: string, kinds: string[]): void => {
    if (id === undefined) {
      pending.push({ where, base, kinds })
      return
    }
    if (used.has(id)) {
      problems.report(where, `the id '${id}' is already used`)
      pending.push({ where, base, kinds })
      return
    }
    used.add(id)
    names.set(where, { id, kinds })
  }
  for (const { field, name } of OPENING_FIELDS) {
    const list: OpeningList = spec[field]
    ;(list ?? []).forEach((entry, i) => claim(`${field}[${i}]`, entry.id, name, [name]))
  }
  ;(spec.items ?? []).forEach((item, i) => {
    const kind = kindFrom(item.kind)
    if (!kind) {
      problems.report(`items[${i}]`, `unknown kind '${item.kind}'`)
      claim(`items[${i}]`, item.id, 'unknown', [slug(item.kind)])
      return
    }
    claim(`items[${i}]`, item.id, kind, family(kind))
  })
  ;(spec.desks ?? []).forEach((desk, i) => claim(`desks[${i}]`, desk.id, 'desk', ['desk', 'workstation']))
  for (const p of pending) {
    let n = 1
    while (used.has(`${p.base}-${n}`)) {
      n++
    }
    used.add(`${p.base}-${n}`)
    names.set(p.where, { id: `${p.base}-${n}`, kinds: p.kinds })
  }
  return names
}

interface Task {
  where: string
  run: () => void
}

/** Places entries in passes, so one may refer to another listed after it; a loop of references is an error. */
function runAll(tasks: Task[], problems: Problems): void {
  let waiting = tasks
  while (waiting.length > 0) {
    const stuck: { task: Task; ref: string }[] = []
    for (const task of waiting) {
      try {
        problems.attempt(task.where, task.run)
      } catch (e) {
        if (!(e instanceof NotYet)) {
          throw e
        }
        stuck.push({ task, ref: e.ref })
      }
    }
    if (stuck.length === waiting.length) {
      const first = stuck[0]!
      problems.texts.push(`${first.task.where}: '${first.ref}' is placed relative to it in turn, so neither can go first`)
      return
    }
    waiting = stuck.map((s) => s.task)
  }
}

function stripPlace<T extends { id?: string; wall: string; at?: unknown }>(entry: T): Omit<T, 'id' | 'wall' | 'at'> {
  const { id: _id, wall: _wall, at: _at, ...rest } = entry
  return rest
}

function featuresOf(room: Room, spec: RoomSpec, findWall: WallFind, problems: Problems): WallFeature[] {
  const counts = new Map<string, number>()
  const features: WallFeature[] = []
  ;(spec.features ?? []).forEach((entry, i) => {
    const where = `features[${i}]`
    problems.attempt(where, () => {
      const d = FEATURE_DEFAULTS[entry.kind]
      const width = entry.width ?? d.width
      const height = entry.height ?? (d.height === 'ceiling' ? room.height : d.height)
      const wall = findWall(entry.wall, where)
      const n = (counts.get(entry.kind) ?? 0) + 1
      counts.set(entry.kind, n)
      features.push({
        id: entry.id ?? `${entry.kind}-${n}`,
        kind: entry.kind,
        wall: wall.id,
        offset: offsetAlong(entry.at, wall.length, width),
        width,
        z: entry.z ?? d.z,
        height,
        protrusion: d.protrusion,
      })
    })
  })
  return features
}

/** Turns a short room spec, as an AI writes it, into a full layout; the error names everything to change. */
export function expandSpec(written: unknown): ExpandResult {
  const input = withSizeNames(written)
  const parsed = roomSpecSchema.safeParse(input)
  if (parsed.success) {
    const problems = new Problems()
    const layout = layoutFrom(parsed.data, problems)
    return layout && problems.texts.length === 0 ? { ok: true, layout, ignored: ignoredParts(input), assumed: assumedParts(parsed.data) } : { ok: false, error: listProblems(problems.texts) }
  }
  const found = schemaProblems(parsed.error.issues, input)
  const problems = new Problems(found.map((p) => `${pathText(p.path) || 'spec'}: ${p.text}`))
  const rest = roomSpecSchema.safeParse(withoutProblems(input, found))
  if (rest.success) {
    for (const { path } of found) {
      problems.broken.add(pathText(path.slice(0, 2)))
    }
    layoutFrom(rest.data, problems)
  }
  return { ok: false, error: listProblems(problems.texts) }
}

function layoutFrom(rawSpec: RoomSpec, problems: Problems): Layout | null {
  const spec = toCentimetres(rawSpec)
  const room = roomOf(spec)
  const problem = roomProblem(room)
  if (problem !== null) {
    problems.texts.push(`room.corners: ${problem}`)
    return null
  }
  const findWall = wallFinder(room)
  const names = namesOf(spec, problems)
  const registry = new Registry([...names].map(([where, name]) => ({ ...name, where })), problems.broken)
  const openings = openingsOf(room, spec, names, registry, findWall, problems)
  const wallFeatures = featuresOf(room, spec, findWall, problems)
  const specItems = spec.items ?? []
  const specDesks = spec.desks ?? []
  const items: FurnitureItem[] = new Array<FurnitureItem>(specItems.length)
  const workstations: Workstation[] = new Array<Workstation>(specDesks.length)
  runAll(
    [
      ...specItems.map((item, i) => {
        const where = `items[${i}]`
        const name = names.get(where)!
        const run = (): void => {
          items[i] = itemFrom(room, item, name.kinds[0] as FurnitureKind, name, `${where} (${item.kind})`, registry, findWall)
        }
        return { where, run }
      }),
      ...specDesks.map((desk, i) => {
        const run = (): void => {
          workstations[i] = deskFrom(room, desk, i, names.get(`desks[${i}]`)!, registry, findWall)
        }
        return { where: `desks[${i}]`, run }
      }),
    ],
    problems,
  )
  return { id: 'room-link', name: spec.name ?? 'Room from a link', room, openings, wallFeatures, items, workstations }
}

