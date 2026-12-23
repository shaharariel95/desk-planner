// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { demoAfterWs } from '../domain/checks/testLayouts'
import { resolveScene } from '../domain/scene/resolveScene'
import { initialEditorState } from '../state/reducer'
import { PlanView } from '../views/plan/PlanView'
import { serializeSvg } from './exportDrawing'

afterEach(cleanup)

function planSvg(): SVGSVGElement {
  const state = { ...initialEditorState(), layout: demoAfterWs(), selectedId: 'ws' }
  const { container } = render(
    createElement(PlanView, { scene: resolveScene(state.layout), checks: [], state, dispatch: () => {}, description: 'The demo room.' }),
  )
  return container.querySelector('svg')!
}

describe('serializeSvg', () => {
  it('leaves the rotate knob out of the drawing', () => {
    const svg = planSvg()
    expect(svg.querySelector('[data-testid="rotate-knob"]')).not.toBeNull()
    const text = serializeSvg(svg)
    expect(text).not.toContain('rotate-knob')
    expect(text.match(/<circle/g)?.length ?? 0).toBe(svg.querySelectorAll('svg[data-symbol] circle').length)
  })

  it('serializes the plan with inline styles and no classes', () => {
    const svg = planSvg()
    const text = serializeSvg(svg)
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(text).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(text).toContain('width="366cm"')
    expect(text).toContain('height="392cm"')
    expect(text).toContain('style="')
    expect(text).not.toContain(' class="')
    expect(text).not.toContain('tabindex')
    expect(svg.getAttribute('class')).toBe('plan')
  })

  it('shows plan symbols in the drawing even when the screen hides them', () => {
    const svg = planSvg()
    for (const el of svg.querySelectorAll<SVGGElement>('[data-export-show]')) {
      el.style.display = 'none'
    }
    const text = serializeSvg(svg)
    const shown = text.match(/<g [^>]*data-export-show[^>]*>/g) ?? []
    expect(shown.length).toBeGreaterThan(3)
    expect(text).toContain('data-symbol="desk-top"')
    for (const tag of shown) {
      expect(tag).not.toMatch(/display:\s*none/)
    }
  })

  it('keeps the title and description', () => {
    const text = serializeSvg(planSvg())
    expect(text).toMatch(/<title[^>]*>Plan view of the room, 274 by 300 cm<\/title>/)
    expect(text).toMatch(/<desc[^>]*>The demo room.<\/desc>/)
  })
})
