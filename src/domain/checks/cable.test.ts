import { describe, expect, it } from 'vitest'
import { defaultWorkstation } from '../../data/workstation'
import { blankLayout, type Layout, type WallFeature } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { rectRoom } from '../walls'
import { cableChecks, cableRuns } from './cable'

const socket = (id: string, wall: WallFeature['wall'], offset: number): WallFeature => ({ id, kind: 'socket', wall, offset, width: 8, z: 30, height: 8, protrusion: 1 })

function layout(sockets: WallFeature[]): Layout {
  return {
    ...blankLayout(),
    room: rectRoom(300, 300, 250),
    openings: [],
    wallFeatures: sockets,
    workstations: [defaultWorkstation('ws', { x: 100, y: 0 })],
  }
}

describe('cable to a socket', () => {
  it('measures the lead from the nearest socket down to the floor and across to the desk', () => {
    const scene = resolveScene(layout([socket('s', 'back', 50)]))
    const desk = scene.workstations[0]!.footprint
    const [r] = cableChecks(scene)
    expect(r).toMatchObject({ id: 'cable:ws', status: 'pass', unit: 'cm', value: 30 + (desk.x - 54) })
    expect(r!.message).toBe(`The nearest socket is on the back wall. A lead from it down to the floor and across to the desk runs about ${30 + (desk.x - 54)} cm, so a standard 1.5 m lead reaches.`)
  })

  it('warns when the nearest socket is further than a standard lead reaches', () => {
    const [r] = cableChecks(resolveScene(layout([socket('s', 'front', 10)])))
    expect(r!.status).toBe('warn')
    expect(r!.value).toBeGreaterThan(150)
    expect(r!.message).toContain('longer than a standard 1.5 m lead. Use a longer lead, or add a socket nearer the desk.')
  })

  it('uses the nearest of two sockets', () => {
    const [r] = cableChecks(resolveScene(layout([socket('far', 'front', 10), socket('near', 'back', 50)])))
    expect(r!.status).toBe('pass')
    expect(r!.involves).toEqual(['ws', 'near'])
  })

  it('says nothing when the room has no socket', () => {
    expect(cableChecks(resolveScene(layout([])))).toEqual([])
  })

  it('gives the run to draw: from the socket to the nearest point of the desk', () => {
    const scene = resolveScene(layout([socket('s', 'back', 50)]))
    const desk = scene.workstations[0]!.footprint
    const [run] = cableRuns(scene)
    expect(run).toMatchObject({ workstationId: 'ws', socketId: 's', from: { x: 54, y: 0.5 }, to: { x: desk.x, y: 0.5 } })
  })
})
