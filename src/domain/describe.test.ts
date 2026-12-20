import { describe, expect, it } from 'vitest'
import { runChecks } from './checks/runChecks'
import { demoAfterWs, demoBefore, testItem } from './checks/testLayouts'
import { describeElevation, describeLayout } from './describe'
import { blankLayout } from './model'
import { resolveScene } from './scene/resolveScene'

function lines(layout = demoBefore(), units: 'cm' | 'in' = 'cm') {
  const scene = resolveScene(layout)
  return describeLayout(scene, runChecks(scene), units)
}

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
      'Workstation: desk 155 by 80 cm, against the back wall, against the right wall; 2 monitors; 2 computers under the right end, 1 on the desk.',
    )
    expect(text.some((l) => l.startsWith('Left leg'))).toBe(false)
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
