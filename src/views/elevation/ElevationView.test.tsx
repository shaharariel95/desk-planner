// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runChecks } from '../../domain/checks/runChecks'
import { demoAfterWs, lRoom, patioRoom, testItem } from '../../domain/checks/testLayouts'
import { blankLayout, type Layout, type Wall } from '../../domain/model'
import { resolveScene } from '../../domain/scene/resolveScene'
import { ElevationView } from './ElevationView'

afterEach(cleanup)

function renderWall(layout: Layout, wall: Wall, onWall: (w: Wall) => void = () => {}) {
  const scene = resolveScene(layout)
  return render(<ElevationView scene={scene} checks={runChecks(scene)} wall={wall} onWall={onWall} units="cm" />)
}

describe('ElevationView', () => {
  it('offers every wall of an L', () => {
    renderWall({ ...blankLayout(), room: lRoom(), openings: [] }, 'c3')
    expect(screen.getAllByRole('radio')).toHaveLength(6)
    expect(screen.getByRole('img', { name: 'Wall 4 elevation, 150 cm by 250 cm' })).toBeTruthy()
  })

  it('draws a patio door as glazing with a mullion at its centre', () => {
    const { container } = renderWall(patioRoom('start'), 'back')
    const patio = container.querySelector('g.el-patio')
    expect(patio?.querySelector('rect')?.getAttribute('width')).toBe('180')
    const mullion = patio?.querySelector('line.el-mullion')
    expect(mullion?.getAttribute('x1')).toBe('150')
    expect(mullion?.getAttribute('x2')).toBe('150')
  })

  it('titles the drawing by wall and size', () => {
    renderWall(blankLayout(), 'back')
    expect(screen.getByRole('img', { name: 'Back wall elevation, 300 cm by 250 cm' })).toBeTruthy()
  })

  it("marks the door's hinge on the right for the demo after's left wall", () => {
    const { container } = renderWall(demoAfterWs(), 'left')
    expect(container.querySelector('.el-door-swing')?.getAttribute('d')).toBe('M 202 50 L 300 150 L 202 250')
  })

  it('flags a face whose item fails a check', () => {
    const layout = {
      ...blankLayout(),
      items: [testItem({ id: 'a', label: 'Wardrobe A', w: 100, d: 60, h: 200 }), testItem({ id: 'b', label: 'Wardrobe B', x: 50, w: 100, d: 60, h: 200 })],
    }
    const { container } = renderWall(layout, 'back')
    expect(container.querySelectorAll('.el-face.flagged-fail')).toHaveLength(2)
  })

  it('flags only the desk top when a check names the whole workstation', () => {
    const { container } = renderWall(demoAfterWs(), 'back')
    const flagged = [...container.querySelectorAll('.el-face.flagged-warn')]
    expect(flagged.length).toBeGreaterThan(0)
    expect(flagged.every((g) => g.classList.contains('el-desk-top'))).toBe(true)
  })

  it('leaves out a label that would spill past its face', () => {
    const { container } = renderWall(demoAfterWs(), 'back')
    expect(container.querySelector('.el-monitor-panel .el-label')).toBeNull()
  })

  it('switches wall from the radio group', () => {
    const onWall = vi.fn()
    renderWall(blankLayout(), 'back', onWall)
    fireEvent.click(screen.getByRole('radio', { name: 'Right wall' }))
    expect(onWall).toHaveBeenCalledWith('right')
  })
})
