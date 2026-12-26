import { describe, expect, it } from 'vitest'
import template from '../../llms/json.txt?raw'
import { runChecks } from '../domain/checks/runChecks'
import { resolveScene } from '../domain/scene/resolveScene'
import type { PersistedState } from '../domain/schema'
import { aiBrief } from '../ui/aiBrief'
import { loadRoom } from './pageApi'
import { loadInitial } from './persistence'
import { readPastedRoom, roomLinkHash, zippedRoomLinkHash } from './roomLink'
import { encodeShare, shareHash } from './shareLink'

const SITE = 'https://desk.example'
const room = { width: 400, depth: 300 }
const noStorage = { getItem: () => null }

async function errorOf(spec: unknown): Promise<string> {
  const answer = await loadRoom(spec, () => {})
  if (answer.ok) {
    throw new Error('the spec was accepted')
  }
  return answer.error
}

async function ignoredIn(spec: unknown): Promise<string[]> {
  const answer = await loadRoom(spec, () => {})
  if (!answer.ok) {
    throw new Error(answer.error)
  }
  return answer.ignored
}

describe('mistakes agents make in a spec', () => {
  it('names every problem at once', async () => {
    const error = await errorOf({
      room,
      doors: [{ wall: 'north' }],
      items: [{ kind: 'jacuzzi', wall: 'left' }, { kind: 'plant' }, { kind: 'bed', wall: 'left' }],
      desks: [{ wall: 'back', monitors: [{ size: 27, angle: 90 }] }],
    })
    expect(error).toMatch(/^4 problems: 1\) /)
    for (const part of ["doors[0]: no wall 'north'", "items[0]: unknown kind 'jacuzzi'", 'items[1] (plant): say where it goes', 'desks[0].monitors[0].angle']) {
      expect(error).toContain(part)
    }
  })

  it('leaves out problems that only follow from another one', async () => {
    const spec = { room, items: [{ id: 'bed', kind: 'bed', wall: 'north' }, { kind: 'nightstand', beside: 'bed' }] }
    expect(await errorOf(spec)).toBe("items[0] (bed): no wall 'north' in this room (walls: back, right, front, left)")
    const badField = { room, items: [{ id: 'bed', kind: 'bed', x: 'left', y: 20 }, { kind: 'nightstand', beside: 'bed' }] }
    expect(await errorOf(badField)).toMatch(/^items\[0\]\.x: /)
  })

  it.each([
    [{ items: [] }, 'room: give { "width": 400, "depth": 300 } or { "corners": [[0,0],[400,0],[400,300],[0,300]] }'],
    [{ room: { width: '400', depth: 300 } }, 'room.width: '],
    [{ room: { corners: [[0, 0], [300, 0]] } }, 'room.corners: '],
    [{ room, desks: [{ wall: 'back', monitors: [true] }] }, 'desks[0].monitors[0]: give a size in inches, a catalogue id or { "size": 27 }'],
    [{ room, items: [{ kind: 'bed', wall: 'left', at: 'middle' }] }, 'items[0].at: give a distance from the wall\'s start, "start", "center" or "end"'],
    [{ room, items: 'bed' }, 'items: '],
    [[], 'spec: '],
  ])('explains %j', async (spec, message) => {
    const error = await errorOf(spec)
    expect(error).toContain(message)
    expect(error).not.toContain('Invalid input: Invalid')
    expect(error).not.toMatch(/: Invalid input$/)
  })

  it('stops at ten problems and counts the rest', async () => {
    const error = await errorOf({ room, items: Array.from({ length: 14 }, () => ({ kind: 'piano', wall: 'left' })) })
    expect(error).toMatch(/^14 problems: 1\) .*; 10\) .*; and 4 more$/)
  })

  it.each([
    [{ room, windws: [{ wall: 'back' }] }, "'windws' isn't a field; did you mean 'windows'?"],
    [{ room, items: [{ kind: 'bed', wall: 'left', length: 160 }] }, "items[0] (bed): 'length' isn't a field; did you mean 'd'?"],
    [{ room, items: [{ kind: 'bed', wall: 'left', offset: 20 }] }, "items[0] (bed): 'offset' isn't a field; did you mean 'at'?"],
    [{ room, desks: [{ wall: 'back', screens: [27] }] }, "desks[0]: 'screens' isn't a field; did you mean 'monitors'?"],
    [{ room, desks: [{ wall: 'back', monitors: [{ inches: 32 }] }] }, "desks[0].monitors[0]: 'inches' isn't a field; did you mean 'size'?"],
    [{ room, desks: [{ wall: 'back', monitors: ['lg-9000'] }] }, "desks[0].monitors[0]: 'lg-9000' isn't in the catalogue, so a plain 24-inch one is used"],
    [{ room: { ...room, colour: 'red' } }, "room: 'colour' isn't a field"],
  ])('opens %j but says what it ignored', async (spec, note) => {
    expect(await ignoredIn(spec)).toEqual([note])
  })

  it('ignores nothing in a spec that uses every field, nor in the llms/json.txt example', async () => {
    const json = template.slice(template.indexOf('```json') + 7, template.indexOf('```', template.indexOf('```json') + 7))
    expect(await ignoredIn(JSON.parse(json))).toEqual([])
    const full = {
      spec: 1,
      name: 'Full',
      units: 'cm',
      room: { corners: [[0, 0], [400, 0], [400, 300], [0, 300]], names: ['A'], height: 240 },
      doors: [{ id: 'd', wall: 'A', at: 0, width: 80, height: 200, hinge: 'start', swing: 'in' }],
      windows: [{ wall: 'Wall 2', sill: 90 }],
      patios: [{ wall: 'Wall 3', opens: 'end' }],
      features: [{ kind: 'socket', wall: 'A', z: 30 }],
      items: [{ id: 'i', kind: 'plant', label: 'P', w: 30, d: 30, h: 50, x: 200, y: 150, rotation: 10 }],
      desks: [{ id: 'k', wall: 'Wall 4', standing: { lowest: 60, highest: 120 }, monitors: [{ size: 27, arm: true, portrait: true, angle: 5 }], computers: ['mini'], chair: true }],
    }
    expect(await ignoredIn(full)).toEqual([])
  })

  it('tells the person what a link left out, with text to send back', async () => {
    const opened = await loadInitial({ hash: roomLinkHash({ room, windws: [] }), storage: noStorage })
    expect(opened.notice).toBe("This room opened, but parts of its spec were ignored: 'windws' isn't a field; did you mean 'windows'?")
    expect(opened.problemForAi).toContain("'windws' isn't a field")
    const broken = await loadInitial({ hash: roomLinkHash({ room, items: [{ kind: 'piano', wall: 'left' }] }), storage: noStorage })
    expect(broken.problemForAi).toContain("items[0]: unknown kind 'piano'")
    const fine = await loadInitial({ hash: roomLinkHash({ room }), storage: noStorage })
    expect([fine.notice, fine.problemForAi]).toEqual([null, null])
  })
})

/** An AI's room, and the same room after the person moved the bed, narrowed the desk and added a plant. */
async function editedRoom(): Promise<{ made: PersistedState; edited: PersistedState }> {
  const spec = { name: 'R', room, items: [{ id: 'bed', kind: 'bed', wall: 'left', at: 20 }], desks: [{ id: 'desk', wall: 'right', width: 160 }] }
  const read = await readPastedRoom(`${SITE}/${await zippedRoomLinkHash(spec)}`)
  if (!read.ok) {
    throw new Error(read.reason)
  }
  const edited = structuredClone(read.state)
  edited.layout.items[0]!.x += 45
  edited.layout.workstations[0]!.desk.width = 140
  edited.layout.items.push({ ...edited.layout.items[0]!, id: 'plant', kind: 'plant', label: 'Plant', x: 200, y: 20, w: 40, d: 40, h: 100 })
  return { made: read.state, edited }
}

describe("reading the person's changes back", () => {
  it('takes a Share link in load() and in the paste box', async () => {
    const { edited } = await editedRoom()
    const link = `${SITE}/${shareHash(await encodeShare(edited))}`
    const answer = await loadRoom(link, () => {})
    expect(answer.ok && answer.name).toBe('R')
    const pasted = await readPastedRoom(`Here it is: ${link}`)
    expect(pasted.ok && pasted.state.layout).toEqual(edited.layout)
    expect(await readPastedRoom(`${SITE}/#s=abc`)).toEqual({ ok: false, reason: 'the link is cut off or garbled' })
  })

  it("lists the person's changes in Copy for AI", async () => {
    const { made, edited } = await editedRoom()
    const checks = runChecks(resolveScene(edited.layout, edited.person), edited.power)
    const text = aiBrief(edited.layout, checks, SITE, made.layout)
    expect(text).toContain('What I changed since your version')
    expect(text).toMatch(/- Moved Double bed 45 cm right/)
    expect(text).toMatch(/- Resized Workstation from 160 cm × .* to 140 cm × /)
    expect(text).toContain('- Added: Plant.')
    expect(aiBrief(made.layout, checks, SITE, made.layout)).toContain("I haven't changed anything since your version.")
    expect(aiBrief(edited.layout, checks, SITE, null)).not.toContain('your version')
  })
})
