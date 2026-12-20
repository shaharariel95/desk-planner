import { CUSTOM_MONITOR, monitorById } from '../../data/monitors'
import { defaultPerson, defaultWorkstation } from '../../data/workstation'
import { blankLayout, type Computer, type Layout, type Monitor, type Opening, type Person, type Room, type Wall, type Workstation } from '../model'
import { rectRoom, roomBounds } from '../walls'

export interface RoomAnswer {
  width: number
  depth: number
  height: number
}

export interface OnboardingAnswers {
  room: RoomAnswer | null
  door: { wall: Wall; offset: number; width: number; height: number; hinge: 'start' | 'end'; swing: 'in' | 'out' } | null
  window: { wall: Wall; offset: number; width: number; sill: number; height: number } | null
  desk: { width: number; depth: number; height: number } | null
  monitors: string[]
  computers: { kind: Computer['kind'] }[]
  stature: number | null
}

export const EMPTY_ANSWERS: OnboardingAnswers = {
  room: null,
  door: null,
  window: null,
  desk: null,
  monitors: [],
  computers: [],
  stature: null,
}

const COMPUTER_SIZES: Record<Computer['kind'], Pick<Computer, 'w' | 'd' | 'h' | 'place'>> = {
  tower: { w: 20, d: 45, h: 45, place: 'under-right' },
  mini: { w: 20, d: 20, h: 5, place: 'desk-right' },
  laptop: { w: 31, d: 22, h: 2, place: 'desk-right' },
}

function monitorFrom(answer: string): Monitor | null {
  const base = { id: crypto.randomUUID(), mount: 'stand' as const, orientation: 'landscape' as const }
  if (answer === 'custom') {
    return { ...base, custom: CUSTOM_MONITOR }
  }
  return monitorById(answer) ? { ...base, catalogueId: answer } : null
}

function computerFrom(kind: Computer['kind'], index: number): Computer {
  const computer: Computer = { id: crypto.randomUUID(), kind, label: `Computer ${index + 1}`, ...COMPUTER_SIZES[kind] }
  if (kind === 'laptop') {
    computer.laptopMode = 'open'
  }
  return computer
}

function workstationFrom(a: OnboardingAnswers, room: Room): Workstation | null {
  if (!a.desk) {
    return null
  }
  const base = defaultWorkstation('ws', { x: (roomBounds(room).w - a.desk.width) / 2, y: 0 })
  return {
    ...base,
    desk: { ...base.desk, ...a.desk, legs: { ...base.desk.legs, depth: Math.max(1, a.desk.depth - 10) } },
    monitors: a.monitors.map(monitorFrom).filter((m): m is Monitor => m !== null),
    computers: a.computers.map((c, i) => computerFrom(c.kind, i)),
  }
}

export function planFromAnswers(a: OnboardingAnswers): { layout: Layout; person: Person } {
  const blank = blankLayout()
  const person = a.stature === null ? defaultPerson() : { ...defaultPerson(), stature: a.stature }
  if (!a.room && !a.door && !a.window && !a.desk) {
    return { layout: blank, person }
  }
  const room = a.room ? rectRoom(a.room.width, a.room.depth, a.room.height) : blank.room
  const openings: Opening[] = a.door ? [{ kind: 'door', id: 'door-1', ...a.door }] : blank.openings
  if (a.window) {
    openings.push({ kind: 'window', id: 'window-1', ...a.window })
  }
  const ws = workstationFrom(a, room)
  return {
    layout: { ...blank, id: 'my-room', name: 'My room', room, openings, workstations: ws ? [ws] : [] },
    person,
  }
}
