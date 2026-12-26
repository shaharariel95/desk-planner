// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, expect, it } from 'vitest'
import App from '../App'
import { AI_ROOM_KEY, AUTOSAVE_MS, loadInitial, STORAGE_KEY } from '../state/persistence'
import { roomLinkHash } from '../state/roomLink'

const room = { width: 400, depth: 300 }
let copied: string[] = []

beforeEach(() => {
  copied = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void copied.push(t) } })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
})

/** The app as it starts, from a link or from what was saved. */
async function start(hash = '') {
  const { state, notice, problemForAi, aiRoom, holdAutosave, firstVisit } = await loadInitial({ hash, storage: localStorage })
  return render(<App initial={state} initialNotice={notice} initialProblemForAi={problemForAi} initialAiRoom={aiRoom} holdAutosave={holdAutosave} firstVisit={firstVisit} />)
}

async function copyForAi(): Promise<string> {
  fireEvent.click(screen.getByRole('button', { name: 'Use with AI' }))
  const dialog = await screen.findByRole('dialog', { name: 'Use with AI' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Copy for AI' }))
  await within(dialog).findByText('Room, spec and checks copied for an AI.')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
  return copied.at(-1)!
}

const saved = () => new Promise((resolve) => setTimeout(resolve, AUTOSAVE_MS + 100))

it("copies a broken link's problem for the AI", async () => {
  const { container } = await start(roomLinkHash({ room, items: [{ kind: 'piano', wall: 'left' }] }))
  fireEvent.click(screen.getByRole('button', { name: 'Copy this for the AI' }))
  expect(await screen.findByRole('button', { name: 'Copied for the AI' })).toBeTruthy()
  expect(copied[0]).toContain("items[0]: unknown kind 'piano'")
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  expect(result.violations.map((v) => v.id)).toEqual([])
})

it('offers no copy button for notices an AI has no part in', async () => {
  await start('#s=broken')
  expect(screen.getByText(/This link couldn't be opened/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Copy this for the AI' })).toBeNull()
})

it('copies the problem with a pasted room, and says what a pasted room left out', async () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Use with AI' }))
  const dialog = await screen.findByRole('dialog', { name: 'Use with AI' })
  const box = within(dialog).getByLabelText('Room from an AI')
  fireEvent.change(box, { target: { value: JSON.stringify({ room, items: [{ kind: 'piano', wall: 'left' }] }) } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open room' }))
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Copy this for the AI' }))
  await waitFor(() => expect(copied[0]).toContain("unknown kind 'piano'"))
  fireEvent.change(box, { target: { value: JSON.stringify({ room, windws: [] }) } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open room' }))
  expect(await screen.findByText(/parts of its spec were ignored: 'windws'/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Copy this for the AI' })).toBeTruthy()
})

it("tells the AI what the person changed since its link, even after closing the page, until they start another plan", async () => {
  await start(roomLinkHash({ name: 'From AI', room }))
  expect(await copyForAi()).toContain("I haven't changed anything since your version.")
  fireEvent.click(screen.getByRole('button', { name: 'Add workstation' }))
  expect(await copyForAi()).toContain('- Added: Workstation.')
  await act(saved)
  expect(localStorage.getItem(STORAGE_KEY)).toContain('From AI')
  cleanup()
  await start()
  expect(await copyForAi()).toContain('- Added: Workstation.')
  fireEvent.click(screen.getByRole('button', { name: 'New plan' }))
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Blank room/ }))
  expect(await copyForAi()).not.toContain('your version')
  await act(saved)
  expect(localStorage.getItem(AI_ROOM_KEY)).toBeNull()
})

it("leaves the saved plan's AI room alone while a link is only being looked at", async () => {
  await start(roomLinkHash({ name: 'First', room }))
  await act(saved)
  const before = localStorage.getItem(AI_ROOM_KEY)
  expect(before).toContain('First')
  cleanup()
  await start(roomLinkHash({ name: 'Second', room }))
  await act(saved)
  expect(localStorage.getItem(AI_ROOM_KEY)).toBe(before)
})
