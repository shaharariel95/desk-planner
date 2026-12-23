import { describe, expect, it } from 'vitest'
import { demoAfterWs, testItem, testWorkstation } from '../../../domain/checks/testLayouts'
import { blankLayout, type Desk, type Layout } from '../../../domain/model'
import { resolveScene } from '../../../domain/scene/resolveScene'
import type { Scene } from '../../../domain/scene/types'
import { sceneMeshes } from '../meshes'
import { modelFor, statusOverlay } from './modelFor'

function modelsOf(scene: Scene): Record<string, string | null> {
  return Object.fromEntries(scene.boxes.map((b) => [b.id, modelFor(scene, b)]))
}

function legsOf(type: Desk['legs']['type'], pattern?: 'solid' | 'holes'): string | null {
  const ws = testWorkstation()
  const layout: Layout = { ...blankLayout(), openings: [], workstations: [{ ...ws, desk: { ...ws.desk, legs: { ...ws.desk.legs, type, pattern } } }] }
  const scene = resolveScene(layout)
  return modelsOf(scene)['ws:leg-l'] ?? null
}

describe('modelFor', () => {
  it('picks a model from the role, the furniture kind and the desk legs', () => {
    const models = modelsOf(resolveScene(demoAfterWs()))
    expect(models['ws:desk']).toBe('desk-top')
    expect(models['ws:leg-l']).toBe('leg-frame')
    expect(models['ws:chair']).toBe('chair')
    expect(models['ws:keyboard']).toBe('keyboard')
    expect(models['ws:mouse']).toBe('mouse')
    expect(Object.values(models)).toEqual(expect.arrayContaining(['tower', 'monitor-arm']))
    expect(legsOf('panel')).toBe('leg-panel')
    expect(legsOf('panel', 'holes')).toBe('leg-panel-holes')
    expect(legsOf('sitstand')).toBe('leg-sitstand')
    expect(legsOf('pedestal')).toBe('leg-pedestal')

    const items = resolveScene({
      ...blankLayout(),
      openings: [],
      items: [
        testItem({ id: 'sofa', kind: 'sofa' }),
        testItem({ id: 'rack', kind: 'coat-rack', layer: 'wall', wall: { wall: 'back', offset: 20, z: 80 } }),
        testItem({ id: 'wardrobe', kind: 'wardrobe' }),
        testItem({ id: 'rug', kind: 'rug', layer: 'rug' }),
      ],
      wallFeatures: [{ id: 'sock', kind: 'socket', wall: 'back', offset: 150, width: 8, z: 30, height: 8, protrusion: 1 }],
    })
    expect(modelsOf(items)).toEqual({ sofa: 'sofa', rack: 'coat-rack', wardrobe: 'wardrobe', rug: 'rug', sock: 'socket' })
  })

  it('gives every furniture kind and wall thing a model', () => {
    const kinds = ['bed-single', 'bed-double', 'bed-queen', 'bed-king', 'drawer-unit', 'bookshelf', 'nightstand', 'floor-fan', 'armchair', 'plant'] as const
    const wallKinds = ['picture', 'wall-shelf', 'tv'] as const
    const scene = resolveScene({
      ...blankLayout(),
      openings: [],
      items: [
        ...kinds.map((kind) => testItem({ id: kind, kind })),
        ...wallKinds.map((kind, i) => testItem({ id: kind, kind, layer: 'wall', wall: { wall: 'back', offset: 20 + i * 30, z: 120 } })),
      ],
      wallFeatures: (['socket', 'switch', 'radiator', 'pipe', 'other'] as const).map((kind, i) => ({
        id: kind,
        kind,
        wall: 'left' as const,
        offset: 20 + i * 40,
        width: 10,
        z: 30,
        height: 10,
        protrusion: 2,
      })),
    })
    expect(modelsOf(scene)).toEqual({
      'bed-single': 'bed',
      'bed-double': 'bed',
      'bed-queen': 'bed',
      'bed-king': 'bed',
      'drawer-unit': 'drawer-unit',
      bookshelf: 'bookshelf',
      nightstand: 'nightstand',
      'floor-fan': 'floor-fan',
      armchair: 'armchair',
      plant: 'plant',
      picture: 'picture',
      'wall-shelf': 'wall-shelf',
      tv: 'tv',
      socket: 'socket',
      switch: 'switch',
      radiator: 'radiator',
      pipe: 'pipe',
      other: null,
    })
  })

  it('draws a monitor on an arm with the arm reaching back to the desk edge and down to the top', () => {
    const layout = demoAfterWs()
    const ws = layout.workstations[0]!
    const stood = { ...ws, monitors: ws.monitors.map((m) => ({ ...m, mount: 'stand' as const })) }
    const onArm = { ...ws, monitors: ws.monitors.map((m) => ({ ...m, mount: 'arm' as const })) }
    const scene = resolveScene({ ...layout, workstations: [onArm] })
    const panel = scene.workstations[0]!.monitors[0]!
    const spec = sceneMeshes(scene, []).find((m) => m.id === panel.id)!
    expect(spec.model).toBe('monitor-arm')
    expect(spec.arm).toEqual({ reach: panel.panel.y, drop: panel.panel.z - scene.workstations[0]!.desk.topZ })
    const onStand = sceneMeshes(resolveScene({ ...layout, workstations: [stood] }), []).find((m) => m.model === 'monitor-panel')!
    expect(onStand.arm).toBeNull()
  })

  it('tells an open laptop from one closed upright', () => {
    const laptop = { id: 'lap', kind: 'laptop' as const, label: 'Laptop', w: 31, d: 22, h: 2, place: 'desk-left' as const }
    const sceneOf = (laptopMode: 'open' | 'closed-vertical') =>
      resolveScene({ ...blankLayout(), openings: [], workstations: [testWorkstation({ computers: [{ ...laptop, laptopMode }] })] })
    expect(modelsOf(sceneOf('open'))['lap']).toBe('laptop-open')
    expect(modelsOf(sceneOf('closed-vertical'))['lap']).toBe('laptop-closed')
    const under = resolveScene({ ...blankLayout(), openings: [], workstations: [testWorkstation({ computers: [{ ...laptop, place: 'under-left', laptopMode: 'closed-vertical' }] })] })
    expect(modelsOf(under)['lap']).toBe('laptop-closed')
  })

  it('turns the chair to face the desk', () => {
    const layout = demoAfterWs()
    const ws = layout.workstations[0]!
    const scene = resolveScene({ ...layout, workstations: [{ ...ws, placement: { ...ws.placement, rotation: 15 } }] })
    const specs = sceneMeshes(scene, [])
    const chair = specs.find((m) => m.id === 'ws:chair')!
    const monitor = specs.find((m) => m.model === 'monitor-arm')!
    expect(chair.modelRotationY).toBeCloseTo(chair.rotationY + Math.PI, 9)
    expect(monitor.modelRotationY).toBe(monitor.rotationY)
    expect(chair.sizeCm.w).toBeCloseTo(50, 9)
    expect(chair.sizeCm.d).toBeCloseTo(50, 9)
    expect(chair.sizeCm.h).toBe(45)
  })

  it('marks failing and warning parts', () => {
    expect(statusOverlay('fail')).toEqual({ color: '#b3261e', opacity: 0.35 })
    expect(statusOverlay('warn')).toEqual({ color: '#c98a1a', opacity: 0.35 })
    expect(statusOverlay('pass')).toBeNull()
    expect(statusOverlay(null)).toBeNull()
  })
})
