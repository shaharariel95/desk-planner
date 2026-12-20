import { describe, expect, it } from 'vitest'
import { CUSTOM_MONITOR } from '../../data/monitors'
import { defaultPerson } from '../../data/workstation'
import { runChecks } from '../checks/runChecks'
import { blankLayout } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { parsePersisted, toPersisted } from '../schema'
import { initialEditorState } from '../../state/reducer'
import { rectRoom } from '../walls'
import { EMPTY_ANSWERS, planFromAnswers, type OnboardingAnswers } from './onboarding'

const full: OnboardingAnswers = {
  room: { width: 320, depth: 280, height: 260 },
  door: { wall: 'left', offset: 150, width: 90, height: 205, hinge: 'end', swing: 'in' },
  window: { wall: 'back', offset: 40, width: 100, sill: 90, height: 120 },
  desk: { width: 160, depth: 80, height: 73 },
  monitors: ['dell-u2724d', 'custom'],
  computers: [{ kind: 'tower' }, { kind: 'laptop' }],
  stature: 190,
}

describe('planFromAnswers', () => {
  it('gives the blank room and the default person when every step is skipped', () => {
    const { layout, person } = planFromAnswers(EMPTY_ANSWERS)
    expect(layout).toEqual(blankLayout())
    expect(person).toEqual(defaultPerson())
  })

  it('builds the room, openings and a centred desk from a full set of answers', () => {
    const { layout } = planFromAnswers(full)
    expect(layout.room).toEqual(rectRoom(320, 280, 260))
    expect(layout.name).toBe('My room')
    expect(layout.openings).toEqual([
      expect.objectContaining({ kind: 'door', ...full.door }),
      expect.objectContaining({ kind: 'window', ...full.window }),
    ])
    const ws = layout.workstations[0]!
    expect(layout.workstations).toHaveLength(1)
    expect(ws.placement).toEqual({ x: 80, y: 0, rotation: 0 })
    expect(ws.desk).toMatchObject({ width: 160, depth: 80, height: 73 })
  })

  it('adds the monitors in order and labels the computers', () => {
    const ws = planFromAnswers(full).layout.workstations[0]!
    expect(ws.monitors.map((m) => m.catalogueId ?? m.custom)).toEqual(['dell-u2724d', CUSTOM_MONITOR])
    expect(ws.computers.map((c) => [c.label, c.kind])).toEqual([
      ['Computer 1', 'tower'],
      ['Computer 2', 'laptop'],
    ])
    expect(ws.computers[0]).toMatchObject({ w: 20, d: 45, h: 45, place: 'under-right' })
    expect(ws.computers[1]).toMatchObject({ place: 'desk-right' })
  })

  it('sets only the stature on the person', () => {
    expect(planFromAnswers(full).person).toEqual({ ...defaultPerson(), stature: 190 })
  })

  it('ignores monitors and computers when there is no desk', () => {
    const { layout } = planFromAnswers({ ...full, desk: null })
    expect(layout.workstations).toEqual([])
  })

  it('builds odd answers without throwing, and the checks report them', () => {
    const tiny = planFromAnswers({ ...EMPTY_ANSWERS, room: { width: 100, depth: 100, height: 250 }, desk: { width: 140, depth: 70, height: 74 } })
    const outside = runChecks(resolveScene(tiny.layout)).find((c) => c.id === 'outside:ws')
    expect(outside?.status).toBe('fail')
    expect(outside?.value).toBeGreaterThan(0)
    const wideDoor = { ...full, door: { ...full.door!, width: 500 } }
    expect(() => runChecks(resolveScene(planFromAnswers(wideDoor).layout))).not.toThrow()
    const unknown = planFromAnswers({ ...full, monitors: ['no-such-monitor', 'dell-u2724d'] })
    expect(unknown.layout.workstations[0]!.monitors.map((m) => m.catalogueId)).toEqual(['dell-u2724d'])
  })

  it('passes validation', () => {
    const { layout, person } = planFromAnswers(full)
    expect(parsePersisted(toPersisted({ ...initialEditorState(), layout, person })).ok).toBe(true)
  })
})
