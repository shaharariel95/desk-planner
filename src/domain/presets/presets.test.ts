import { describe, expect, it } from 'vitest'
import { runChecks } from '../checks/runChecks'
import type { Layout } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { parsePersisted, toPersisted } from '../schema'
import { initialEditorState } from '../../state/reducer'
import { PRESETS, presetById } from './presets'

function checks(layout: Layout) {
  return runChecks(resolveScene(layout))
}

function check(layout: Layout, prefix: string) {
  const r = checks(layout).find((c) => c.id.startsWith(prefix))
  if (!r) {
    throw new Error(`no ${prefix} result`)
  }
  return r
}

const before = () => presetById('small-office-before').layout()
const after = () => presetById('small-office-after').layout()
const bedroom = () => presetById('bedroom-office').layout()

describe('presets', () => {
  it('lists the blank room first, then the two small-office demos, the bedroom office and the L-shaped study', () => {
    expect(PRESETS.map((p) => p.id)).toEqual(['blank', 'small-office-before', 'small-office-after', 'bedroom-office', 'l-shaped-study'])
  })

  it('draws the L-shaped study as a six-wall room with no failing check, and its door opens fully', () => {
    const layout = presetById('l-shaped-study').layout()
    expect(layout.room.corners).toHaveLength(6)
    expect(layout.workstations).toHaveLength(1)
    expect(checks(layout).filter((c) => c.status === 'fail')).toEqual([])
    expect(check(layout, 'door-swing:').value).toBe(90)
  })

  it('stops the door at 82° on the drawer unit in the small office before', () => {
    expect(check(before(), 'door-swing:').value).toBeCloseTo(81.8, 0)
  })

  it('overhangs the left of the desk by 9 cm in the small office before', () => {
    const r = check(before(), 'monitor-fit:ws')
    expect(r.value).toBe(9)
    expect(r.message).toContain('left')
  })

  it('leaves 75 cm of legroom in the small office after', () => {
    expect(check(after(), 'legroom:ws').value).toBe(75)
  })

  it('opens the door fully with 21 cm to spare in the small office after', () => {
    const r = check(after(), 'door-swing:')
    expect(r.value).toBe(90)
    expect(r.message).toContain('21 cm')
  })

  it('has the 85 cm shelf at 155 cm and the coats by the door in the small office before', () => {
    const items = before().items
    expect(items.find((i) => i.label === 'Shelf')).toMatchObject({ layer: 'wall', w: 85, wall: { z: 155 } })
    expect(items.some((i) => i.label === 'Coats')).toBe(true)
  })

  it('puts two U2724D on an arm, two towers under the right end and a closed laptop in the small office after', () => {
    const ws = after().workstations[0]!
    expect(ws.monitors.map((m) => [m.catalogueId, m.mount])).toEqual([
      ['dell-u2724d', 'arm'],
      ['dell-u2724d', 'arm'],
    ])
    expect(ws.computers.filter((c) => c.kind === 'tower')).toEqual([
      expect.objectContaining({ w: 22, d: 47, h: 48, place: 'under-right' }),
      expect.objectContaining({ w: 22, d: 47, h: 48, place: 'under-right' }),
    ])
    expect(ws.computers.find((c) => c.kind === 'laptop')).toMatchObject({ place: 'desk-right', laptopMode: 'closed-vertical' })
  })

  it('furnishes the bedroom office without any failing check, and its door opens fully', () => {
    const layout = bedroom()
    expect(layout.items.some((i) => i.kind.startsWith('bed-'))).toBe(true)
    expect(layout.items.some((i) => i.kind === 'wardrobe')).toBe(true)
    expect(layout.workstations).toHaveLength(1)
    expect(checks(layout).filter((c) => c.status === 'fail')).toEqual([])
    expect(check(layout, 'door-swing:').value).toBe(90)
  })

  it('matches the app’s blank room', () => {
    expect(presetById('blank').layout()).toEqual(initialEditorState().layout)
  })

  it('says the room depth is assumed only for the small-office demos', () => {
    for (const p of PRESETS) {
      expect(p.description.includes('assumed')).toBe(p.id.startsWith('small-office'))
    }
  })

  it('returns a fresh copy on every call', () => {
    const a = after()
    a.workstations[0]!.desk.width = 1
    expect(after().workstations[0]!.desk.width).toBe(155)
  })

  it('passes validation for every preset', () => {
    for (const p of PRESETS) {
      const state = { ...initialEditorState(), layout: p.layout() }
      expect(parsePersisted(toPersisted(state)).ok).toBe(true)
    }
  })
})
