import { describe, expect, it } from 'vitest'
import { runChecks } from './checks/runChecks'
import { demoAfterWs, demoBefore, lRoom, patioRoom, testItem } from './checks/testLayouts'
import { describeElevation, describeLayout } from './describe'
import { blankLayout } from './model'
import { resolveScene } from './scene/resolveScene'

function lines(layout = demoBefore(), units: 'cm' | 'in' = 'cm') {
  const scene = resolveScene(layout)
  return describeLayout(scene, runChecks(scene), units)
}

describe('describeLayout on an L', () => {
  const l = (patch = {}) => ({ ...blankLayout(), room: lRoom(), openings: [], ...patch })

  it('gives the outline, then one line per wall', () => {
    const text = lines(l())
    expect(text[0]).toBe('Room: 6 walls, 300 × 300 cm overall, floor 6.8 m², ceiling 250 cm.')
    expect(text.slice(1, 7)).toEqual([
      'Back wall: 300 cm.',
      'Right wall: 150 cm.',
      'Wall 3: 150 cm.',
      'Wall 4: 150 cm.',
      'Front wall: 150 cm.',
      'Left wall: 300 cm.',
    ])
  })

  it('places an item by its two nearest walls', () => {
    const box = testItem({ id: 'box', label: 'Box', x: 90, y: 180, w: 60, d: 100 })
    expect(lines(l({ items: [box] }))).toContain('Box, 60 by 100 cm, against Wall 4, 20 cm from the front wall.')
  })

  it('names the wall a door or a wall item is on', () => {
    const door = { id: 'd', kind: 'door' as const, wall: 'c3', offset: 20, width: 80, height: 200, hinge: 'start' as const, swing: 'in' as const }
    const shelf = testItem({ id: 'shelf', label: 'Shelf', layer: 'wall', w: 60, d: 25, h: 30, wall: { wall: 'c2', offset: 40, z: 150 } })
    const text = lines(l({ openings: [door], items: [shelf] }))
    expect(text).toContain('Door on Wall 4, 80 cm wide, opening into the room.')
    expect(text).toContain('Shelf on Wall 3, 60 cm wide, bottom edge at 150 cm.')
  })
})

describe('describeLayout', () => {
  it('describes the room, doors and items in plain sentences', () => {
    const text = lines()
    expect(text).toContain('Room: 274 by 300 cm, ceiling 250 cm.')
    expect(text).toContain('Door on the left wall, 98 cm wide, opening into the room.')
    expect(text).toContain('Drawer unit, 40 by 38 cm, against the back wall, 97 cm from the left wall.')
  })

  it('describes a turned item with its true size and angle', () => {
    const layout = { ...blankLayout(), openings: [], items: [testItem({ id: 'desk', label: 'Desk', x: 50, y: 40, w: 120, d: 60, rotation: 30 })] }
    expect(lines(layout)).toContain('Desk, 120 by 60 cm, turned 30°, 40 cm from the back wall, 50 cm from the left wall.')
  })

  it('describes a turned workstation with its angle', () => {
    const ws = demoAfterWs().workstations[0]!
    const layout = { ...demoAfterWs(), workstations: [{ ...ws, placement: { x: 60, y: 40, rotation: 30 } }] }
    expect(lines(layout).find((l) => l.startsWith('Workstation:'))).toMatch(/^Workstation: desk 155 by 80 cm, turned 30°, /)
  })

  it('describes a workstation in one sentence instead of part by part', () => {
    const text = lines(demoAfterWs())
    expect(text).toContain(
      'Workstation: desk 155 by 80 cm, against the back wall, against the right wall; 2 monitors; 2 computers under the right end, 1 on the desk; keyboard and mouse.',
    )
    expect(text.some((l) => l.startsWith('Left leg'))).toBe(false)
  })

  it('mentions the keyboard and mouse', () => {
    const ws = demoAfterWs().workstations[0]!
    const kit = { keyboard: { w: 44, d: 14, h: 3 }, mouse: { w: 6, d: 11, h: 4 } }
    const sentence = (patch: Partial<typeof ws>) => lines({ ...demoAfterWs(), workstations: [{ ...ws, ...patch }] }).find((l) => l.startsWith('Workstation:'))
    expect(sentence(kit)).toMatch(/; keyboard and mouse\.$/)
    expect(sentence({ ...kit, mouse: null })).toMatch(/; keyboard\.$/)
    expect(sentence({ keyboard: null, mouse: null })).toMatch(/1 on the desk\.$/)
  })

  it('states check results as words, not colours', () => {
    expect(lines().some((l) => l.startsWith('Warning: Door on the left wall: opening angle.'))).toBe(true)
  })

  it('describes wall items by wall and height', () => {
    const layout = { ...demoBefore(), items: [testItem({ id: 'pic', label: 'Picture', layer: 'wall', w: 60, d: 3, h: 40, wall: { wall: 'back', offset: 50, z: 150 } })] }
    expect(lines(layout)).toContain('Picture on the back wall, 60 cm wide, bottom edge at 150 cm.')
  })

  it('describes one wall as an elevation, openings first, then what stands in front of it', () => {
    const layout = {
      ...blankLayout(),
      openings: [...blankLayout().openings, { kind: 'window' as const, id: 'win', wall: 'back' as const, offset: 150, width: 100, sill: 90, height: 120 }],
      items: [testItem({ id: 'wardrobe', label: 'Wardrobe', x: 20, y: 0, w: 100, d: 60, h: 200 })],
    }
    const scene = resolveScene(layout)
    expect(describeElevation(scene, 'back', 'cm')).toBe(
      'Back wall elevation: 300 by 250 cm. Window 100 cm wide, sill at 90 cm. In front of the wall: Wardrobe, 0 to 200 cm high.',
    )
    expect(describeElevation(scene, 'back', 'in')).toBe(
      'Back wall elevation: 118″ by 98″. Window 39″ wide, sill at 35″. In front of the wall: Wardrobe, 0″ to 79″ high.',
    )
    expect(describeElevation(scene, 'right', 'cm')).toBe('Right wall elevation: 300 by 250 cm. Nothing stands within 60 cm of the wall.')
  })

  it('uses the chosen units', () => {
    expect(lines(demoBefore(), 'in')[0]).toBe('Room: 108″ by 118″, ceiling 98″.')
  })
})

describe('patio doors in the text', () => {
  it('gives the width and the clear opening', () => {
    expect(describeLayout(resolveScene(patioRoom('start')), [], 'cm')).toContain('Patio door on the back wall, 180 cm wide, opening 90 cm.')
  })

  it('names it in the elevation text', () => {
    expect(describeElevation(resolveScene(patioRoom('start')), 'back', 'cm')).toContain('Patio door 180 cm wide.')
  })
})
