import { describe, expect, it } from 'vitest'
import { resolveScene } from '../../domain/scene/resolveScene'
import { demoAfterWs, demoBefore, lRoom, testItem } from '../../domain/checks/testLayouts'
import { blankLayout } from '../../domain/model'
import { dimensionLines, type DimLine } from './dimensions'

describe('dimensionLines', () => {
  it('always dimensions the room', () => {
    const lines = dimensionLines(resolveScene(demoBefore()), null)
    expect(lines.map((l) => l.label)).toEqual([274, 300])
  })

  it('draws the selected wall of a rectangle when the room dimensions do not', () => {
    const scene = resolveScene(demoBefore())
    const front = dimensionLines(scene, null, { wall: 'front' })
    expect(front).toHaveLength(3)
    expect(front[2]).toMatchObject({ from: { x: 274, y: 300 }, to: { x: 0, y: 300 }, label: 274 })
    expect(dimensionLines(scene, null, { wall: 'back' })).toHaveLength(2)
    expect(dimensionLines(scene, null, { wall: 'left' })).toHaveLength(2)
  })

  it('draws the gaps either side of a selected mount', () => {
    const scene = resolveScene(demoBefore())
    const lines = dimensionLines(scene, 'w', { mount: { wall: 'back', offset: 87, width: 100 } })
    expect(lines.slice(2).map((l) => [l.label, l.offset])).toEqual([
      [87, -9],
      [87, -9],
    ])
    expect(lines[2]).toMatchObject({ from: { x: 0, y: 0 }, to: { x: 87, y: 0 } })
    const atStart = dimensionLines(scene, 'w', { mount: { wall: 'back', offset: 0, width: 100 } })
    expect(atStart.slice(2).map((l) => l.label)).toEqual([174])
  })

  it('adds size and wall distances for the selected item, skipping zero gaps', () => {
    const lines = dimensionLines(resolveScene(demoBefore()), 'drawer')
    expect(lines.map((l) => l.label).sort((a, b) => a - b)).toEqual([38, 40, 97, 137, 262, 274, 300])
  })

  it('dimensions a turned item along its edges', () => {
    const layout = { ...blankLayout(), openings: [], items: [testItem({ id: 'desk', x: 50, y: 40, w: 120, d: 60, rotation: 30 })] }
    const scene = resolveScene(layout)
    const { shape, box } = scene.boxes[0]!
    const lines = dimensionLines(scene, 'desk')
    const isEdge = (l: DimLine): boolean =>
      shape.some((p, i) => {
        const q = shape[(i + 1) % 4]!
        return Math.hypot(l.from.x - p.x, l.from.y - p.y) < 1e-9 && Math.hypot(l.to.x - q.x, l.to.y - q.y) < 1e-9
      })
    const edges = lines.filter(isEdge)
    expect(edges.map((l) => l.label).sort((a, b) => a - b)).toEqual([60, 120])
    const left = lines.find((l) => l.from.x === 0 && l.from.y === l.to.y && l.from.y > 0)
    const leftmost = [...shape].sort((a, b) => a.x - b.x)[0]!
    expect(left?.to).toEqual(leftmost)
    expect(left?.label).toBe(50)
    const top = lines.find((l) => l.from.y === 0 && l.from.x === l.to.x && l.from.x > 0)
    expect(top?.label).toBe(40)
    expect(lines.map((l) => l.label)).toContain(Math.round((300 - box.x - box.w) * 10) / 10)
  })

  it('dimensions a selected workstation by its desk footprint', () => {
    const lines = dimensionLines(resolveScene(demoAfterWs()), 'ws')
    expect(lines.map((l) => l.label).sort((a, b) => a - b)).toEqual([75, 80, 119, 155, 220, 274, 300])
    const legroom = lines.find((x) => x.label === 75)
    expect([legroom?.from.x, legroom?.to.x].sort()).toEqual([135, 210])
    const l = demoAfterWs()
    const ws = l.workstations[0]
    if (!ws) {
      throw new Error('no workstation')
    }
    const lDesk = { ...ws, desk: { ...ws.desk, shape: 'L' as const, wing: { side: 'right' as const, length: 120, depth: 50 } } }
    const lLines = dimensionLines(resolveScene({ ...l, workstations: [lDesk] }), 'ws')
    expect(lLines.map((x) => x.label)).toContain(120)
  })

  it('dimensions every wall of an L, outside it', () => {
    const lines = dimensionLines(resolveScene({ ...blankLayout(), openings: [], room: lRoom() }), null)
    expect(lines.map((l) => l.label)).toEqual([300, 150, 150, 150, 150, 300])
    expect(lines.every((l) => l.offset > 0)).toBe(true)
  })

  it('measures an item in an L to its two nearest walls, square to each', () => {
    const layout = { ...blankLayout(), openings: [], room: lRoom(), items: [testItem({ id: 'box', x: 100, y: 200, w: 30, d: 30 })] }
    const gaps = dimensionLines(resolveScene(layout), 'box').filter((l) => l.offset === 0)
    expect(gaps.map((l) => l.label).sort((a, b) => a - b)).toEqual([20, 70])
    const inner = gaps.find((l) => l.label === 20)
    expect(inner?.from.x === 150 || inner?.to.x === 150).toBe(true)
  })

  it('draws the left-wall distance from the wall to the item edge', () => {
    const gap = dimensionLines(resolveScene(demoBefore()), 'drawer').find((l) => l.label === 97)
    expect(gap?.from.x).toBe(0)
    expect(gap?.to.x).toBe(97)
  })
})
