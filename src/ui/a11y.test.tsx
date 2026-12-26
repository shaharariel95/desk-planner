// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import App from '../App'
import { loadElevation } from '../views/elevation/loadElevation'
import { runChecks } from '../domain/checks/runChecks'
import { demoAfterWs, lRoom } from '../domain/checks/testLayouts'
import { blankLayout } from '../domain/model'
import { presetById } from '../domain/presets/presets'
import { resolveScene } from '../domain/scene/resolveScene'
import { toPersisted } from '../domain/schema'
import { initialEditorState, reducer } from '../state/reducer'
import { PlanView } from '../views/plan/PlanView'
import { PrintSheet } from '../views/print/PrintSheet'

beforeAll(() => loadElevation())
afterEach(cleanup)

async function violations(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)
}

describe('accessibility', () => {
  it('has no axe violations on first load', async () => {
    const { container } = render(<App />)
    expect(await violations(container)).toEqual([])
  })

  it('has no axe violations with furniture and a selection', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Double bed' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add window' }))
    expect(await violations(container)).toEqual([])
  })

  it('keeps axe clean with an insert menu open', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Desk' }))
    expect(screen.getByRole('menu')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('keeps axe clean on an L-shaped plan', async () => {
    const layout = { ...blankLayout(), room: lRoom(), openings: [{ kind: 'window' as const, id: 'w', wall: 'c3', offset: 40, width: 60, sill: 90, height: 120 }] }
    const state = { ...initialEditorState(), layout }
    const { container } = render(<PlanView scene={resolveScene(layout)} checks={[]} state={state} dispatch={() => {}} description="An L-shaped room." />)
    expect(await violations(container)).toEqual([])
  })

  it('keeps axe clean with the corner handles showing', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit room shape' }))
    expect(screen.getAllByRole('button', { name: /^Corner of / })).toHaveLength(4)
    expect(await violations(container)).toEqual([])
  })

  it('keeps axe clean with a wall selected', async () => {
    const { container } = render(<App />)
    fireEvent.focus(screen.getByRole('button', { name: /^Back wall, / }))
    expect(screen.getByRole('heading', { name: 'Selected: Back wall' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  it('keeps axe clean with the knob showing', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Double bed' }))
    expect(container.querySelector('[data-testid="rotate-knob"]')).not.toBeNull()
    expect(await violations(container)).toEqual([])
  })

  it('adds, edits and removes a wall feature with no axe violations', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Add wall feature' }))
    const group = screen.getByRole('group', { name: 'Socket 1' })
    fireEvent.change(within(group).getByLabelText('Kind'), { target: { value: 'radiator' } })
    expect(screen.getByRole('group', { name: 'Radiator 1' })).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Remove radiator 1' }))
    expect(screen.queryByRole('group', { name: 'Radiator 1' })).toBeNull()
  })

  it('switches drawing with the arrow keys, with no axe violations on the elevation', async () => {
    const { container } = render(<App />)
    const plan = screen.getByRole('tab', { name: 'Plan' })
    expect(plan.getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(plan, { key: 'ArrowRight' })
    const elevations = screen.getByRole('tab', { name: 'Wall elevations' })
    expect(elevations.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(elevations)
    expect(screen.getByRole('img', { name: /^Back wall elevation/ })).toBeTruthy()
    expect(screen.getByText('Blank room, back wall elevation')).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.keyDown(elevations, { key: 'Home' })
    expect(screen.getByRole('tab', { name: 'Plan' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Blank room, plan view')).toBeTruthy()
  })

  it('opens the 3D tab with End and explains a missing WebGL with no axe violations', async () => {
    const { container } = render(<App />)
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Plan' }), { key: 'End' })
    expect(screen.getByRole('tab', { name: '3D' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText(/The 3D view needs WebGL/)).toBeTruthy()
    expect(screen.getByText('Blank room, 3D view')).toBeTruthy()
    expect(await violations(container)).toEqual([])
  })

  describe('workstation panel', () => {
    function addWorkstation() {
      const view = render(<App />)
      fireEvent.click(screen.getByRole('button', { name: 'Add workstation' }))
      fireEvent.change(screen.getByLabelText('Monitor to add'), { target: { value: 'dell-u2724d' } })
      fireEvent.click(screen.getByRole('button', { name: 'Add monitor' }))
      fireEvent.click(screen.getByRole('button', { name: 'Add computer' }))
      return view
    }

    it('has no axe violations with a U2724D and a tower added', async () => {
      const { container } = addWorkstation()
      expect(screen.getByRole('heading', { name: 'Selected: Workstation' })).toBeTruthy()
      expect(within(screen.getByRole('group', { name: 'Monitor 1' })).getByLabelText('Model')).toHaveProperty('value', 'dell-u2724d')
      expect(screen.getByRole('group', { name: 'Computer 1' })).toBeTruthy()
      expect(await violations(container)).toEqual([])
    })

    it('names every new control', () => {
      addWorkstation()
      for (const control of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input, select, button')) {
        expect(control.getAttribute('aria-label') ?? control.labels?.[0]?.textContent ?? control.textContent).toBeTruthy()
      }
    })

    it('groups the catalogue by brand and reveals custom fields for a custom monitor', () => {
      addWorkstation()
      const picker = screen.getByLabelText('Monitor to add')
      expect([...picker.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Dell', 'BenQ', 'ASUS', 'LG'])
      expect(within(picker).getByRole('option', { name: 'Custom monitor' })).toBeTruthy()
      const monitor = screen.getByRole('group', { name: 'Monitor 1' })
      expect(within(monitor).queryByLabelText('Diagonal')).toBeNull()
      fireEvent.change(within(monitor).getByLabelText('Model'), { target: { value: 'custom' } })
      expect(within(screen.getByRole('group', { name: 'Monitor 1' })).getByLabelText('Diagonal')).toBeTruthy()
    })

    it('places the workstation by typed distances from the walls', () => {
      addWorkstation()
      fireEvent.change(screen.getByLabelText('From the left wall'), { target: { value: '119' } })
      fireEvent.change(screen.getByLabelText('From the back wall'), { target: { value: '20' } })
      expect(screen.getByRole('button', { name: /^Workstation, 140 by 70 cm, at 119, 20/ })).toBeTruthy()
    })

    it('lists the workstation in the room and shows the person and power settings', () => {
      addWorkstation()
      const list = screen.getByRole('region', { name: 'In the room' })
      expect(within(list).getByRole('button', { name: 'Workstation' })).toBeTruthy()
      expect(screen.getByLabelText('Your height')).toBeTruthy()
      expect(screen.getByLabelText('Circuit')).toBeTruthy()
      expect(within(screen.getByLabelText('Drawing details')).getByText('Items').nextElementSibling?.textContent).toBe('1')
    })
  })

  it('gives every form control an accessible name', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Wardrobe' }))
    for (const control of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input, select, button')) {
      expect(control.getAttribute('aria-label') ?? control.labels?.[0]?.textContent ?? control.textContent).toBeTruthy()
    }
  })

  it('states check status in words', () => {
    render(<App />)
    const checks = screen.getByRole('region', { name: 'Fit checks' })
    fireEvent.click(within(checks).getByRole('button', { name: /^Show \d+ passing checks?$/ }))
    expect(within(checks).getAllByText(/^(Pass|Warning|Fail):$/).length).toBeGreaterThan(0)
  })

  it('undoes an added plant with Ctrl+Z, and the toolbar has no axe violations', async () => {
    const { container } = render(<App />)
    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo.getAttribute('aria-keyshortcuts')).toBe('Control+Z Meta+Z')
    expect((undo as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Plant' }))
    const selected = screen.getByRole('region', { name: 'Selected: Plant' })
    expect(await violations(container)).toEqual([])
    fireEvent.keyDown(within(selected).getByLabelText('Name'), { key: 'z', ctrlKey: true })
    expect(screen.queryByRole('region', { name: 'Selected: Plant' })).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
    expect(screen.queryByRole('region', { name: 'Selected: Plant' })).toBeNull()
    expect((screen.getByRole('button', { name: 'Redo' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('undoes with Ctrl+Z while a checkbox has focus', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start comparing' }))
    const ghost = screen.getByLabelText('Show the other layout as a ghost')
    ghost.focus()
    fireEvent.keyDown(ghost, { key: 'z', ctrlKey: true })
    expect(screen.queryByLabelText('Show the other layout as a ghost')).toBeNull()
  })

  it('opens the share dialog with a labelled link field and no axe violations', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    const dialog = await screen.findByRole('dialog', { name: 'Share this plan' })
    const field = await within(dialog).findByDisplayValue(/#s=[A-Za-z0-9_-]+$/)
    expect(field).toBe(within(dialog).getByLabelText('Link to this plan'))
    expect(await violations(container)).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Copy link' }))
    expect(await within(dialog).findByText('Select the link and copy it.')).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Copy for AI' })).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens Use with AI, which copies the room for an AI or shows it to copy by hand', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Use with AI' }))
    const dialog = await screen.findByRole('dialog', { name: 'Use with AI' })
    expect(within(dialog).getByRole('link', { name: 'llms.txt' }).getAttribute('href')).toBe('/llms.txt')
    expect(await violations(container)).toEqual([])
    const copied: string[] = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void copied.push(t) } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Copy for AI' }))
    expect(await within(dialog).findByText('Room, spec and checks copied for an AI.')).toBeTruthy()
    expect(copied[0]).toContain('/#r=')
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Copy for AI' }))
    expect(await within(dialog).findByText('Select the text and copy it.')).toBeTruthy()
    expect((within(dialog).getByLabelText('Text for an AI') as HTMLTextAreaElement).value).toBe(copied[0])
    expect(await violations(container)).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens a room pasted from an AI, undoably, and says what is wrong with a bad one', async () => {
    const { container } = render(<App />)
    const before = screen.getByText(/, plan view$/).textContent
    fireEvent.click(screen.getByRole('button', { name: 'Use with AI' }))
    const dialog = await screen.findByRole('dialog', { name: 'Use with AI' })
    const box = within(dialog).getByLabelText('Room from an AI')
    fireEvent.change(box, { target: { value: '{"room":{"width":300,"depth":300},"items":[{"kind":"piano","x":1,"y":1}]}' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open room' }))
    expect(await within(dialog).findByText("That room couldn't be opened: items[0]: unknown kind 'piano'.")).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.change(box, { target: { value: 'Here it is:\n```json\n{"name":"Pasted study","room":{"width":300,"depth":300}}\n```' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open room' }))
    expect(await screen.findByText('Pasted study, plan view')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByText(before!)).toBeTruthy()
  })

  it('opens a room from deskPlanner.load in the page, undoably, even from the setup wizard', async () => {
    render(<App firstVisit />)
    const answer = await act(() => window.deskPlanner!.load({ name: 'Agent study', room: { width: 300, depth: 300 } }))
    expect(answer.ok).toBe(true)
    expect(await screen.findByText('Agent study, plan view')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.queryByText('Agent study, plan view')).toBeNull()
  })

  it('starts a new plan from a preset, undoably, with no axe violations', async () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Plant' }))
    fireEvent.click(screen.getByRole('button', { name: 'New plan' }))
    const dialog = await screen.findByRole('dialog', { name: 'Start a new plan' })
    for (const title of ['Blank room', 'Small office, before', 'Small office, after', 'Bedroom office', 'Set up step by step']) {
      expect(within(dialog).getByRole('button', { name: new RegExp(`^${title}`) })).toBeTruthy()
    }
    expect(await violations(container)).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: /^Small office, after/ }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Small office, after, plan view')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Compare' })).getByRole('radio', { name: 'Small office, before' })).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
    expect(screen.getByText('Blank room, plan view')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /Plant/ }).length).toBeGreaterThan(1)
  })

  it.each([
    ['the editor', false],
    ['the setup wizard', true],
  ])('makes a link to llms.txt for AI agents the first thing to tab to in %s', (_where, firstVisit) => {
    render(<App firstVisit={firstVisit} />)
    const first = document.body.querySelector('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')
    expect(first?.textContent).toBe('AI agent? Start here: build a room as a link (see /llms.txt)')
    expect(first?.getAttribute('href')).toBe('/llms.txt')
  })

  it('has no axe violations on any setup step', async () => {
    const { container } = render(<App firstVisit />)
    for (let step = 1; step <= 5; step += 1) {
      expect(screen.getByText(`Step ${step} of 5`)).toBeTruthy()
      expect(await violations(container)).toEqual([])
      if (step < 5) {
        fireEvent.click(screen.getByRole('button', { name: 'Next' }))
      }
    }
  })

  it('undoes opening a file', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Plant' }))
    const state = { ...initialEditorState(), layout: presetById('bedroom-office').layout() }
    const file = new File([JSON.stringify(toPersisted(state))], 'bedroom.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Open file'), { target: { files: [file] } })
    expect(await screen.findByText('Bedroom office, plan view')).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
    expect(screen.getByText('Blank room, plan view')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /Plant/ }).length).toBeGreaterThan(1)
  })

  it('reopens a file saved while showing Before the way it was saved', async () => {
    render(<App />)
    let state = initialEditorState()
    state = reducer({ ...state, layout: { ...state.layout, name: 'My room' } }, { type: 'startCompare' })
    state = reducer(state, { type: 'setWallLength', wall: 'back', length: 400 })
    state = reducer(state, { type: 'switchLayout' })
    const file = new File([JSON.stringify(toPersisted(state))], 'my-room.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Open file'), { target: { files: [file] } })
    const compare = await screen.findByRole('region', { name: 'Compare' })
    expect((within(compare).getByRole('radio', { name: 'Before' }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(within(compare).getByRole('button', { name: 'Stop comparing' }))
    expect(screen.getByText('My room, plan view')).toBeTruthy()
  })

  it('shows a notice in a live region and dismisses it', () => {
    render(<App initialNotice="Your saved plan couldn't be read, so a blank room is shown." />)
    const status = screen.getByRole('status')
    expect(status.textContent).toContain("Your saved plan couldn't be read")
    fireEvent.click(within(status).getByRole('button', { name: 'Dismiss' }))
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('compares two layouts from the panel with no axe violations', async () => {
    const { container } = render(<App />)
    const compare = screen.getByRole('region', { name: 'Compare' })
    fireEvent.click(within(compare).getByRole('button', { name: 'Start comparing' }))
    expect(within(compare).getByText('No changes')).toBeTruthy()
    const after = within(compare).getByRole('radio', { name: 'After' }) as HTMLInputElement
    expect(after.checked).toBe(true)
    expect((within(compare).getByLabelText('Show the other layout as a ghost') as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Plant' }))
    expect(within(compare).getByText('Added: Plant.')).toBeTruthy()
    expect(await violations(container)).toEqual([])
    fireEvent.click(within(compare).getByRole('radio', { name: 'Before' }))
    expect(screen.getByText('Before, plan view')).toBeTruthy()
    fireEvent.change(within(compare).getByLabelText('Name of this layout'), { target: { value: 'Option A' } })
    expect(within(compare).getByRole('radio', { name: 'Option A' })).toBeTruthy()
    fireEvent.click(within(compare).getByRole('button', { name: 'Stop comparing' }))
    expect(screen.getByText('Option A, plan view')).toBeTruthy()
    expect(within(compare).getByRole('button', { name: 'Start comparing' })).toBeTruthy()
  })

  it('has no axe violations on the print sheet', async () => {
    const layout = demoAfterWs()
    const state = initialEditorState()
    const scene = resolveScene(layout, state.person)
    const { container } = render(<PrintSheet scene={scene} checks={runChecks(scene, state.power)} units="in" layout={layout} />)
    expect(container.querySelector('.scale-bar')!.textContent).toBe('020″39″')
    expect(await violations(container)).toEqual([])
  })

  it('describes the plan drawing as text', () => {
    render(<App />)
    const plan = screen.getByRole('group', { name: /Plan view of the room, 300 by 300 cm/ })
    expect(plan.querySelector('desc')?.textContent).toContain('Room: 300 by 300 cm')
  })
})
