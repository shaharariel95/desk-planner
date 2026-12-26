import { templateFor } from '../../data/furniture'
import { OPENING_DEFAULTS } from '../../data/wallThings'
import { defaultWorkstation } from '../../data/workstation'
import { kindFrom, STANDING, type RoomSpec, type SpecDesk, type SpecItem } from './roomSpec'

/** Ceiling height of a room that doesn't give one, in cm. */
export const DEFAULT_HEIGHT = 250

type Part = [given: unknown, text: string]

function line(where: string, parts: Part[]): string[] {
  const missing = parts.filter(([given]) => given === undefined).map(([, text]) => text)
  return missing.length === 0 ? [] : [`${where}: ${missing.join(', ')}`]
}

function place(entry: { wall?: string; at?: unknown }): Part {
  return [entry.wall === undefined ? true : entry.at, 'centred on its wall']
}

function itemLine(item: SpecItem, i: number): string[] {
  const kind = kindFrom(item.kind)
  if (!kind) {
    return []
  }
  const t = templateFor(kind)
  return line(`items[${i}] (${item.kind})`, [place(item), [item.w, `width ${t.w} cm`], [item.d, `depth ${t.d} cm`], [item.h, `height ${t.h} cm`]])
}

function deskLine(desk: SpecDesk, i: number): string[] {
  const base = defaultWorkstation('', { x: 0, y: 0 }).desk
  const standing: Part = [desk.standing === true ? undefined : desk.standing || desk.height, desk.standing ? `standing range ${STANDING.min} to ${STANDING.max} cm` : `height ${String(base.height)} cm`]
  return line(`desks[${i}]`, [
    place(desk),
    [desk.width, `width ${base.width} cm`],
    [desk.depth, `depth ${base.depth} cm`],
    standing,
    [desk.material, `${base.material} top`],
    [desk.monitors, 'no monitors'],
  ])
}

/** What an accepted spec left out, with the default used, so its author knows what to ask the person about. */
export function assumedParts(spec: RoomSpec): string[] {
  const { door, window, opening, patio } = OPENING_DEFAULTS
  const size = (entry: { width?: number; height?: number }, d: { width: number; height: number }): Part[] => [
    [entry.width, `width ${d.width} cm`],
    [entry.height, `height ${d.height} cm`],
  ]
  return [
    ...line('room', [[spec.room.height, `ceiling height ${DEFAULT_HEIGHT} cm`]]),
    ...(spec.doors ?? []).flatMap((o, i) => line(`doors[${i}]`, [place(o), ...size(o, door), [o.swing, 'opens inwards'], [o.hinge, 'hinge at the start']])),
    ...(spec.windows ?? []).flatMap((o, i) => line(`windows[${i}]`, [place(o), ...size(o, window), [o.sill, `sill ${window.sill} cm`]])),
    ...(spec.doorways ?? []).flatMap((o, i) => line(`doorways[${i}]`, [place(o), ...size(o, opening)])),
    ...(spec.patios ?? []).flatMap((o, i) => line(`patios[${i}]`, [place(o), ...size(o, patio), [o.opens, 'opens at the start']])),
    ...(spec.items ?? []).flatMap(itemLine),
    ...(spec.desks ?? []).flatMap(deskLine),
  ]
}
