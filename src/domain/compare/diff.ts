import { colourName } from '../colour'
import { turnedBounds } from '../geometry/shape'
import type { Layout, Opening, Room, Rotation, Vec2, WallFeature, Workstation } from '../model'
import { formatLength, type Units } from '../units'
import { isRectangle, roomBounds, roomWalls, wallRef, wallRefOf } from '../walls'
import { workstationSize } from '../workstation'

export interface Size3 {
  w: number
  d: number
  h: number
}

export type Change =
  | { kind: 'added' | 'removed'; id: string; label: string }
  | { kind: 'moved'; id: string; label: string; dx: number; dy: number; from: Rotation; to: Rotation }
  | { kind: 'resized'; id: string; label: string; from: Size3; to: Size3 }
  | { kind: 'room'; from: Size3; to: Size3 }
  /** A wall by name; `from` is null for a new wall, `to` for a removed one. */
  | { kind: 'wall'; id: string; label: string; from: number | null; to: number | null }
  | { kind: 'opening'; id: string; label: string }
  /** `to` is null when it went back to the usual colour. */
  | { kind: 'colour'; id: string; label: string; to: string | null }
  | { kind: 'setup'; id: string; label: string; parts: string[] }
  | { kind: 'gear'; label: string; count: number }

interface Placed {
  id: string
  label: string
  x: number
  y: number
  rotation: Rotation
  color?: string
  size: Size3
  centre: Vec2
}

const OPENING_NAMES: Record<Opening['kind'], string> = { door: 'Door', window: 'Window', opening: 'Opening', patio: 'Patio door' }
const FEATURE_NAMES: Record<WallFeature['kind'], string> = {
  socket: 'Socket',
  radiator: 'Radiator',
  switch: 'Switch',
  pipe: 'Pipe',
  other: 'Wall feature',
}
const GEAR = [
  { mount: 'arm', label: 'monitor arm' },
  { mount: 'stand', label: 'monitor stand' },
] as const

function onWall(room: Room, name: string, wall: Opening['wall']): string {
  return `${name} on ${wallRefOf(room, wall)}`
}

function wallChanges(before: Room, after: Room): Change[] {
  const was = roomWalls(before)
  const now = new Map(roomWalls(after).map((w) => [w.id, w]))
  const changes: Change[] = []
  for (const w of was) {
    const n = now.get(w.id)
    if (!n) {
      changes.push({ kind: 'wall', id: w.id, label: w.name, from: w.length, to: null })
    } else if (Math.abs(n.length - w.length) >= 0.5) {
      changes.push({ kind: 'wall', id: w.id, label: n.name, from: w.length, to: n.length })
    }
  }
  const ids = new Set(was.map((w) => w.id))
  for (const n of now.values()) {
    if (!ids.has(n.id)) {
      changes.push({ kind: 'wall', id: n.id, label: n.name, from: null, to: n.length })
    }
  }
  return changes
}

function wallElements(layout: Layout): Map<string, { label: string; json: string }> {
  const entries = [
    ...layout.openings.map((o) => [o.id, { label: onWall(layout.room, OPENING_NAMES[o.kind], o.wall), json: JSON.stringify(o) }] as const),
    ...layout.wallFeatures.map((f) => [f.id, { label: onWall(layout.room, f.label ?? FEATURE_NAMES[f.kind], f.wall), json: JSON.stringify(f) }] as const),
  ]
  return new Map(entries)
}

function deskSize(ws: Workstation): Size3 {
  const { desk } = ws
  return { w: desk.width, d: desk.depth, h: typeof desk.height === 'number' ? desk.height : desk.height.max }
}

/** A turn keeps the centre and a resize keeps the corner, so each is measured from the point it keeps. */
function movement(old: Placed, now: Placed): { dx: number; dy: number } {
  const turned = old.rotation !== now.rotation
  const from = turned ? old.centre : old
  const to = turned ? now.centre : now
  const round = (v: number): number => Math.round(v * 1000) / 1000 + 0
  return { dx: round(to.x - from.x), dy: round(to.y - from.y) }
}

function centreOf(x: number, y: number, w: number, d: number, rotation: Rotation): Vec2 {
  const box = turnedBounds(w, d, rotation)
  return { x: x + box.w / 2, y: y + box.d / 2 }
}

function placed(layout: Layout): Map<string, Placed> {
  const items = layout.items.map(
    (i): Placed => ({
      id: i.id,
      label: i.label,
      x: i.x,
      y: i.y,
      rotation: i.rotation,
      color: i.color,
      size: { w: i.w, d: i.d, h: i.h },
      centre: centreOf(i.x, i.y, i.w, i.d, i.rotation),
    }),
  )
  const stations = layout.workstations.map((ws): Placed => {
    const { x, y, rotation } = ws.placement
    const size = workstationSize(ws)
    return { id: ws.id, label: ws.label, color: ws.desk.color, ...ws.placement, size: deskSize(ws), centre: centreOf(x, y, size.w, size.d, rotation) }
  })
  return new Map([...items, ...stations].map((p) => [p.id, p]))
}

function setupParts(ws: Workstation): [string, string][] {
  const { width: _w, depth: _d, height: _h, color: _c, ...desk } = ws.desk
  return [
    ['desk', JSON.stringify(desk)],
    ['monitors', JSON.stringify(ws.monitors)],
    ['monitor position', JSON.stringify(ws.monitorGroup)],
    ['computers', JSON.stringify(ws.computers)],
    ['under-desk units', JSON.stringify(ws.underDesk)],
    ['chair', JSON.stringify(ws.chair)],
  ]
}

function changedParts(before: Workstation, after: Workstation): string[] {
  const now = new Map(setupParts(after))
  return setupParts(before)
    .filter(([part, json]) => now.get(part) !== json)
    .map(([part]) => part)
}

function colourChange(id: string, label: string, from: string | undefined, to: string | undefined): Change[] {
  return from === to ? [] : [{ kind: 'colour', id, label, to: to ?? null }]
}

function sameSize(a: Size3, b: Size3): boolean {
  return a.w === b.w && a.d === b.d && a.h === b.h
}

function mountCount(layout: Layout, mount: 'arm' | 'stand'): number {
  return layout.workstations.reduce((n, ws) => n + ws.monitors.filter((m) => m.mount === mount).length, 0)
}

export function diffLayouts(before: Layout, after: Layout): Change[] {
  const changes: Change[] = []
  const boundsBefore = roomBounds(before.room)
  const boundsAfter = roomBounds(after.room)
  const roomBefore = { w: boundsBefore.w, d: boundsBefore.d, h: before.room.height }
  const roomAfter = { w: boundsAfter.w, d: boundsAfter.d, h: after.room.height }
  if (isRectangle(before.room) && isRectangle(after.room)) {
    if (!sameSize(roomBefore, roomAfter)) {
      changes.push({ kind: 'room', from: roomBefore, to: roomAfter })
    }
  } else {
    if (roomBefore.h !== roomAfter.h) {
      changes.push({ kind: 'room', from: roomBefore, to: roomAfter })
    }
    changes.push(...wallChanges(before.room, after.room))
  }

  changes.push(...colourChange('floor', 'the floor', before.room.floorColor, after.room.floorColor))
  changes.push(...colourChange('walls', 'the walls', before.room.wallColor, after.room.wallColor))

  const wallsBefore = wallElements(before)
  const wallsAfter = wallElements(after)
  for (const [id, old] of wallsBefore) {
    const now = wallsAfter.get(id)
    if (!now) {
      changes.push({ kind: 'removed', id, label: old.label })
    } else if (now.json !== old.json) {
      changes.push({ kind: 'opening', id, label: now.label })
    }
  }
  for (const [id, now] of wallsAfter) {
    if (!wallsBefore.has(id)) {
      changes.push({ kind: 'added', id, label: now.label })
    }
  }

  const placedBefore = placed(before)
  const placedAfter = placed(after)
  for (const [id, old] of placedBefore) {
    const now = placedAfter.get(id)
    if (!now) {
      changes.push({ kind: 'removed', id, label: old.label })
      continue
    }
    const shift = movement(old, now)
    if (shift.dx !== 0 || shift.dy !== 0 || now.rotation !== old.rotation) {
      changes.push({ kind: 'moved', id, label: now.label, ...shift, from: old.rotation, to: now.rotation })
    }
    if (!sameSize(old.size, now.size)) {
      changes.push({ kind: 'resized', id, label: now.label, from: old.size, to: now.size })
    }
    changes.push(...colourChange(id, now.label, old.color, now.color))
    const wsBefore = before.workstations.find((ws) => ws.id === id)
    const wsAfter = after.workstations.find((ws) => ws.id === id)
    const parts = wsBefore && wsAfter ? changedParts(wsBefore, wsAfter) : []
    if (parts.length > 0) {
      changes.push({ kind: 'setup', id, label: now.label, parts })
    }
  }
  for (const [id, now] of placedAfter) {
    if (!placedBefore.has(id)) {
      changes.push({ kind: 'added', id, label: now.label })
    }
  }

  for (const { mount, label } of GEAR) {
    const count = mountCount(after, mount) - mountCount(before, mount)
    if (count > 0) {
      changes.push({ kind: 'gear', label, count })
    }
  }
  return changes
}

function formatSize(s: Size3, units: Units): string {
  return [s.w, s.d, s.h].map((v) => formatLength(v, units)).join(' × ')
}

function lowerFirst(text: string): string {
  return `${text[0]?.toLowerCase() ?? ''}${text.slice(1)}`
}

export function describeChange(c: Change, units: Units): string {
  switch (c.kind) {
    case 'added':
      return `Added: ${c.label}.`
    case 'removed':
      return `Removed: ${c.label}.`
    case 'moved': {
      const steps: string[] = []
      if (c.dx !== 0) {
        steps.push(`${formatLength(Math.abs(c.dx), units)} ${c.dx > 0 ? 'right' : 'left'}`)
      }
      if (c.dy !== 0) {
        steps.push(`${formatLength(Math.abs(c.dy), units)} towards the ${c.dy > 0 ? 'front' : 'back'}`)
      }
      const turn = `from ${c.from}° to ${c.to}°`
      if (steps.length === 0) {
        return `Turned ${c.label} ${turn}.`
      }
      return `Moved ${c.label} ${steps.join(' and ')}${c.from !== c.to ? `, and turned it ${turn}` : ''}.`
    }
    case 'resized':
      return `Resized ${c.label} from ${formatSize(c.from, units)} to ${formatSize(c.to, units)}.`
    case 'room':
      return `Resized the room from ${formatSize(c.from, units)} to ${formatSize(c.to, units)}.`
    case 'wall': {
      const ref = wallRef(c.label)
      if (c.from === null) {
        return `Added ${ref}.`
      }
      if (c.to === null) {
        return `Removed ${ref}.`
      }
      return `Changed ${ref} from ${formatLength(c.from, units)} to ${formatLength(c.to, units)}.`
    }
    case 'opening':
      return `Changed the ${lowerFirst(c.label)}.`
    case 'colour':
      return c.to === null ? `Put ${c.label} back to the usual colour.` : `Coloured ${c.label} ${colourName(c.to)}.`
    case 'setup': {
      const last = c.parts.at(-1) ?? ''
      const list = c.parts.length > 1 ? `${c.parts.slice(0, -1).join(', ')} and ${last}` : last
      return `Changed ${c.label}: ${list}.`
    }
    case 'gear':
      return `New: ${c.count} ${c.label}${c.count === 1 ? '' : 's'}.`
  }
}
