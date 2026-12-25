import { describe, expect, it } from 'vitest'
import { runChecks } from '../checks/runChecks'
import { customMonitor, testWorkstation } from '../checks/testLayouts'
import { sceneMeshes } from '../../views/three/meshes'
import { describeLayout } from '../describe'
import { viewingDistance } from '../ergonomics'
import { angleFacingYou } from '../facing'
import { quadBounds, quadOverlapDepth, type Quad } from '../geometry/shape'
import { blankLayout, type Monitor, type Vec2, type Workstation } from '../model'
import { defaultPerson } from '../../data/workstation'
import { layoutWorkstation, partShape } from './workstationLayout'
import { resolveScene } from './resolveScene'

const person = defaultPerson()

const monitors = (angles: number[], patch: Partial<Monitor> = {}): Monitor[] =>
  angles.map((angle, i) => ({ id: `m${i + 1}`, custom: customMonitor(`M${i + 1}`, 27, 60), mount: 'stand', orientation: 'landscape', angle, ...patch }))

const setup = (angles: number[], patch: Partial<Workstation> = {}, monitor: Partial<Monitor> = {}): Workstation => {
  const base = testWorkstation()
  return { ...base, desk: { ...base.desk, width: 180, depth: 80 }, chair: { w: 50, d: 50, seatHeight: 45 }, monitors: monitors(angles, monitor), ...patch }
}

function shapes(ws: ReturnType<typeof layoutWorkstation>, role = 'monitor-panel'): Quad[] {
  return ws.parts.filter((p) => p.role === role).map(partShape)
}

const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y)

describe('angled monitors', () => {
  it('leaves straight monitors exactly where they were', () => {
    const { angle: _a, ...plain } = monitors([0])[0]!
    const without = layoutWorkstation(setup([], { monitors: [plain, { ...plain, id: 'm2' }] }))
    expect(layoutWorkstation(setup([0, 0])).parts.map((p) => p.box)).toEqual(without.parts.map((p) => p.box))
    expect(without.seat).toBeCloseTo(90)
  })

  it('swings the right monitor in from the edge it shares, and seats you at the straight one', () => {
    const ws = layoutWorkstation(setup([0, 35]))
    const [main, side] = shapes(ws)
    expect(ws.monitors.map((m) => m.turn)).toEqual([0, 35])
    // corners: back-left, back-right, front-right, front-left
    expect(gap(main![2], side![3])).toBeCloseTo(0)
    expect(side![2].y - side![3].y).toBeCloseTo(60 * Math.sin((35 * Math.PI) / 180))
    expect(ws.seat).toBeCloseTo((main![0].x + main![1].x) / 2)
    expect(ws.chair!.x + ws.chair!.w / 2).toBeCloseTo(ws.seat)
  })

  it('mirrors a left monitor', () => {
    const ws = layoutWorkstation(setup([35, 0]))
    const [side, main] = shapes(ws)
    expect(ws.monitors.map((m) => m.turn)).toEqual([-35, 0])
    expect(gap(main![3], side![2])).toBeCloseTo(0)
    expect(side![3].y).toBeGreaterThan(side![2].y + 30)
    expect(ws.seat).toBeCloseTo((main![0].x + main![1].x) / 2)
  })

  it('seats you at the seam when both of two monitors are angled', () => {
    const ws = layoutWorkstation(setup([30, 30]))
    expect(ws.monitors.map((m) => m.turn)).toEqual([-30, 30])
    expect(ws.seat).toBeCloseTo(90)
  })

  it('keeps a single or middle monitor straight, since it is already in front of you', () => {
    expect(layoutWorkstation(setup([40])).monitors.map((m) => m.turn)).toEqual([0])
    expect(layoutWorkstation(setup([30, 30, 30])).monitors.map((m) => m.turn)).toEqual([-30, 0, 30])
  })

  it.each([
    [[0, 35]],
    [[60, 0, 60]],
    [[20, 0, 0, 45]],
    [[30, 30, 30, 30]],
    [[0, 0, 50, 10]],
    [[0, 0, 10, 50]],
  ])('keeps the panels %j apart, in front of the desk back edge and centred on the desk', (angles) => {
    const ws = layoutWorkstation(setup(angles))
    const panels = shapes(ws)
    panels.forEach((a, i) => {
      for (const b of panels.slice(i + 1)) {
        expect(quadOverlapDepth(a, b) ?? 0).toBeLessThan(0.01)
      }
    })
    const all = [...panels, ...shapes(ws, 'monitor-stand')].map(quadBounds)
    expect(Math.min(...all.map((b) => b.y))).toBeGreaterThanOrEqual(-0.01)
    const ends = panels.map(quadBounds)
    const left = Math.min(...ends.map((b) => b.x))
    const right = Math.max(...ends.map((b) => b.x + b.w))
    expect((left + right) / 2).toBeCloseTo(90)
  })

  it('turns the stand with its panel, and both with the desk', () => {
    const layout = { ...blankLayout(), workstations: [setup([0, 35], { placement: { x: 50, y: 50, rotation: 350 } })] }
    const scene = resolveScene(layout)
    const angleOf = (id: string) => scene.boxes.find((b) => b.id === id)?.angle
    expect([angleOf('m1'), angleOf('m2'), angleOf('m2:stand')]).toEqual([350, 25, 25])
  })
})

describe('views of angled monitors', () => {
  const sceneOf = (ws: Workstation) => resolveScene({ ...blankLayout(), workstations: [ws] })

  it('says how many are angled in the plan description', () => {
    expect(describeLayout(sceneOf(setup([0, 35])), [], 'cm').join(' ')).toContain('2 monitors (1 angled)')
    expect(describeLayout(sceneOf(setup([0, 0])), [], 'cm').join(' ')).not.toContain('angled')
  })

  it.each([
    [[0, 35], 180],
    [[45, 0], 180],
    [[0, 45], 110],
  ])('clamps the arms of monitors %j to a %i cm wide desk', (angles, width) => {
    const scene = sceneOf(setup(angles, { desk: { ...setup([]).desk, width }, monitorGroup: { centreOffset: 0, setback: 25 } }, { mount: 'arm' }))
    const ws = scene.workstations[0]!
    const specs = sceneMeshes(scene, [])
    for (const m of ws.monitors) {
      const { reach } = specs.find((s) => s.id === m.id)!.arm!
      const [bl, br] = partShape({ box: m.panel, turn: m.turn })
      const rad = (m.turn * Math.PI) / 180
      const clamp = { x: (bl.x + br.x) / 2 + Math.sin(rad) * reach, y: (bl.y + br.y) / 2 - Math.cos(rad) * reach }
      expect(clamp.y).toBeGreaterThanOrEqual(-0.01)
      expect(clamp.x).toBeGreaterThanOrEqual(-0.01)
      expect(clamp.x).toBeLessThanOrEqual(width + 0.01)
    }
  })
})

describe('facing a monitor to you', () => {
  it('finds the angle at which the screen looks straight at your eyes', () => {
    const ws = setup([0, 0])
    const angle = angleFacingYou(ws, 'm2', person)!
    expect(angle).toBeGreaterThan(25)
    expect(angle).toBeLessThanOrEqual(60)
    const turned = layoutWorkstation({ ...ws, monitors: monitors([0, angle]) })
    const side = shapes(turned)[1]!
    const centre = { x: (side[2].x + side[3].x) / 2, y: (side[2].y + side[3].y) / 2 }
    const eye = { x: turned.seat, y: turned.desk.depth + person.eyeBeyondDeskEdge }
    const toEye = (Math.atan2(centre.x - eye.x, eye.y - centre.y) * 180) / Math.PI
    expect(Math.abs(toEye - angle)).toBeLessThanOrEqual(1)
  })

  it('faces both sides of three monitors evenly, whichever is turned first', () => {
    const start = setup([0, 0, 0])
    const left = angleFacingYou(start, 'm1', person)!
    const right = angleFacingYou({ ...start, monitors: monitors([left, 0, 0]) }, 'm3', person)!
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
    expect(layoutWorkstation(setup([left, 0, 0])).monitors.map((m) => m.turn)).toEqual([-left, 0, 0])
    expect(angleFacingYou(setup([left, 0, 0]), 'm2', person)).toBeNull()
  })

  it('has no angle for the monitor already in front of you', () => {
    expect(angleFacingYou(setup([0]), 'm1', person)).toBeNull()
    expect(angleFacingYou(setup([0, 0, 0]), 'm2', person)).toBeNull()
    expect(angleFacingYou(setup([0, 0]), 'gone', person)).toBeNull()
  })
})

describe('checks with angled monitors', () => {
  const check = (ws: Workstation, id: string) =>
    runChecks(resolveScene({ ...blankLayout(), workstations: [ws] })).find((c) => c.id.startsWith(id))!

  it('measures the viewing distance to the turned screen', () => {
    const ws = setup([0, 45])
    const scene = resolveScene({ ...blankLayout(), workstations: [ws] }).workstations[0]!
    const side = shapes(scene)[1]!
    const centre = { x: (side[2].x + side[3].x) / 2, y: (side[2].y + side[3].y) / 2 }
    const eye = { x: scene.seat, y: scene.desk.depth + person.eyeBeyondDeskEdge }
    expect(viewingDistance(scene, scene.monitors[0]!, person)).toBeCloseTo(eye.y - 20, 1)
    expect(Math.abs(viewingDistance(scene, scene.monitors[1]!, person) - gap(centre, eye))).toBeLessThan(2)
  })

  it('judges the desk width by the turned screens', () => {
    const narrow = { desk: { ...setup([]).desk, width: 112 } }
    expect(check(setup([0, 0], narrow), 'monitor-fit').value).toBe(8 / 2)
    expect(check(setup([0, 45], narrow), 'monitor-fit').status).toBe('pass')
  })

  it('judges the desk depth by the turned stand', () => {
    const straight = check(setup([0, 0]), 'monitor-depth').value!
    expect(straight).toBe(20)
    expect(check(setup([0, 45]), 'monitor-depth').value!).toBeGreaterThan(40)
  })
})
