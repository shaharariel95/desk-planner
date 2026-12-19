import { describe, expect, it } from 'vitest'
import type { FurnitureItem, Layout, WallFeature } from '../model'
import { resolveScene } from '../scene/resolveScene'
import { clearanceChecks } from './clearance'
import { corridorRoom, testItem } from './testLayouts'

function run(items: FurnitureItem[], extra: Partial<Layout> = {}) {
  return clearanceChecks(resolveScene({ ...corridorRoom(items), ...extra }))
}

const bed = testItem({ id: 'bed', kind: 'bed-single', label: 'Single bed', x: 0, y: 200, w: 200, d: 90, h: 50 })

describe('front clearance', () => {
  it('warns when a bed is 40 cm in front of a wardrobe', () => {
    const wardrobe = testItem({ id: 'w', kind: 'wardrobe', label: 'Wardrobe', x: 0, y: 100, w: 100, d: 60, h: 200 })
    const r = run([wardrobe, bed]).find((c) => c.id === 'front-clearance:w')
    expect(r).toMatchObject({ status: 'warn', value: 40, involves: ['w', 'bed'] })
    expect(r?.message).toBe('40 cm in front of Wardrobe, needs 60.')
  })

  it('looks the other way when the wardrobe is turned round', () => {
    const wardrobe = testItem({ id: 'w', kind: 'wardrobe', label: 'Wardrobe', x: 0, y: 100, w: 100, d: 60, h: 200, rotation: 180 })
    expect(run([wardrobe, bed]).find((c) => c.id === 'front-clearance:w')).toMatchObject({ status: 'pass', value: 100 })
  })

  it('measures toward the left wall at rotation 90', () => {
    const drawers = testItem({ id: 'd', kind: 'drawer-unit', label: 'Drawers', x: 30, y: 100, w: 60, d: 40, h: 70, rotation: 90 })
    expect(run([drawers]).find((c) => c.id === 'front-clearance:d')).toMatchObject({ status: 'warn', value: 30 })
  })
})

describe('radiator', () => {
  const radiator: WallFeature = { id: 'rad', kind: 'radiator', wall: 'back', offset: 50, width: 100, z: 10, height: 60, protrusion: 10 }

  it('warns when furniture stands 5 cm from a radiator', () => {
    const shelf = testItem({ id: 's', kind: 'bookshelf', label: 'Bookshelf', x: 60, y: 15, w: 80, d: 30, h: 180 })
    expect(run([shelf], { wallFeatures: [radiator] }).find((c) => c.id === 'radiator:rad')).toMatchObject({ status: 'warn', value: 5 })
  })

  it('passes a clear radiator', () => {
    expect(run([], { wallFeatures: [radiator] }).find((c) => c.id === 'radiator:rad')?.status).toBe('pass')
  })
})

describe('window', () => {
  const window = { kind: 'window' as const, id: 'win', wall: 'back' as const, offset: 50, width: 100, sill: 90, height: 120 }
  const withWindow = (item: FurnitureItem) => run([item], { openings: [...corridorRoom([]).openings, window] })

  it('warns about a 120 cm bookshelf under a 90 cm sill', () => {
    const shelf = testItem({ id: 's', kind: 'bookshelf', label: 'Bookshelf', x: 60, y: 0, w: 80, d: 30, h: 120 })
    expect(withWindow(shelf).find((c) => c.id === 'window-blocked:win:s')?.status).toBe('warn')
  })

  it('lets a 60 cm nightstand stand there', () => {
    const stand = testItem({ id: 'n', kind: 'nightstand', label: 'Nightstand', x: 60, y: 0, w: 40, d: 40, h: 60 })
    expect(withWindow(stand).filter((c) => c.id.startsWith('window-blocked'))).toEqual([])
  })
})
