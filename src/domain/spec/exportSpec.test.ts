import { describe, expect, it } from 'vitest'
import { quadBounds } from '../geometry/shape'
import type { Layout } from '../model'
import { PRESETS } from '../presets/presets'
import { resolveScene } from '../scene/resolveScene'
import { expandSpec } from './expandSpec'
import { exportSpec } from './exportSpec'

function expand(spec: unknown): Layout {
  const r = expandSpec(spec)
  if (!r.ok) {
    throw new Error(r.error)
  }
  return r.layout
}

/** Everything but what sits inside a desk (legs, computers, monitors), which the spec only sketches. */
function boxes(layout: Layout): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  const desks = new Set(layout.workstations.map((w) => w.id))
  for (const b of resolveScene(layout).boxes) {
    if (desks.has(b.sourceId) && b.role !== 'desk-top') {
      continue
    }
    const q = quadBounds(b.shape)
    out[`${b.sourceId}:${b.label}`] = [q.x, q.y, q.w, q.d, b.box.z, b.box.h].map((n) => Math.round(n))
  }
  return out
}

describe('exportSpec', () => {
  it.each(PRESETS.map((p) => [p.id, p.layout()] as const))('%s expands back to the same boxes and openings', (_id, layout) => {
    const again = expand(JSON.parse(JSON.stringify(exportSpec(layout))))
    expect(boxes(again)).toEqual(boxes(layout))
    const wallIndex = (l: Layout, wall: string) => l.room.corners.findIndex((c) => c.id === wall)
    expect(again.openings.map((o) => [o.kind, wallIndex(again, o.wall), Math.round(o.offset), o.width])).toEqual(
      layout.openings.map((o) => [o.kind, wallIndex(layout, o.wall), Math.round(o.offset), o.width]),
    )
    expect(again.room.corners.map((c) => [c.x, c.y])).toEqual(layout.room.corners.map((c) => [c.x, c.y]))
  })

  it('writes things on a wall by wall and offset, and loose things by their centre', () => {
    const layout = expand({
      room: { width: 400, depth: 300 },
      items: [
        { id: 'bed', kind: 'bed-double', wall: 'left', at: 20 },
        { id: 'shelf', kind: 'bookshelf', wall: 'back', at: 10, gap: 5 },
        { id: 'rug', kind: 'rug', x: 200, y: 150, rotation: 90 },
      ],
    })
    expect(exportSpec(layout).items).toEqual([
      { id: 'bed', kind: 'bed-double', wall: 'left', at: 20 },
      { id: 'shelf', kind: 'bookshelf', wall: 'back', at: 10, gap: 5 },
      { id: 'rug', kind: 'rug', x: 200, y: 150, rotation: 90 },
    ])
  })

  it('leaves out sizes and labels that match the defaults', () => {
    const layout = expand({ room: { width: 400, depth: 300 }, items: [{ id: 'w', kind: 'wardrobe', wall: 'back', at: 0, w: 120, label: 'Big wardrobe' }] })
    expect(exportSpec(layout).items).toEqual([{ id: 'w', kind: 'wardrobe', label: 'Big wardrobe', wall: 'back', at: 0, w: 120 }])
    expect(exportSpec(layout).room).toEqual({ width: 400, depth: 300, height: 250 })
  })

  it('writes desks with their monitors, computers and chair', () => {
    const layout = expand({
      room: { width: 400, depth: 300 },
      desks: [{ id: 'd', wall: 'right', at: 30, width: 160, standing: true, monitors: [27, { size: 32, arm: true }], computers: ['tower'], chair: false }],
    })
    expect(exportSpec(layout).desks).toEqual([
      { id: 'd', wall: 'right', at: 30, width: 160, standing: true, monitors: ['dell-u2724d', { size: 32, arm: true }], computers: ['tower'], chair: false },
    ])
  })

  it('writes the angle of a turned monitor', () => {
    const monitors = ['dell-u2724d', { model: 'dell-u2724d', angle: 35 }]
    expect(exportSpec(expand({ room: { width: 400, depth: 300 }, desks: [{ wall: 'back', monitors }] })).desks![0]!.monitors).toEqual(monitors)
  })

  it('writes a desk material and a standing range only when they differ from the defaults', () => {
    const layout = expand({
      room: { width: 400, depth: 300 },
      desks: [
        { id: 'a', wall: 'back', material: 'steel-frame', standing: { lowest: 60, highest: 120 } },
        { id: 'b', wall: 'front', standing: true },
      ],
    })
    const [a, b] = exportSpec(layout).desks!
    expect(a).toMatchObject({ material: 'steel-frame', standing: { lowest: 60, highest: 120 } })
    expect(b).not.toHaveProperty('material')
    expect(b!.standing).toBe(true)
  })

  it('writes a room that is not a rectangle as corners with its wall names', () => {
    const corners: [number, number][] = [[0, 0], [300, 0], [300, 200], [150, 200], [150, 300], [0, 300]]
    const layout = expand({ room: { corners, names: ['Window wall'] }, windows: [{ wall: 'window', at: 50 }] })
    const spec = exportSpec(layout)
    expect(spec.room).toEqual({ corners, names: ['Window wall', 'Wall 2', 'Wall 3', 'Wall 4', 'Wall 5', 'Wall 6'], height: 250 })
    expect(spec.windows).toEqual([{ id: 'window-1', wall: 'Window wall', at: 50 }])
  })
})
