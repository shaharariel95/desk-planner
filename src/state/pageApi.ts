import { runChecks } from '../domain/checks/runChecks'
import type { CheckResult } from '../domain/checks/types'
import type { PersistedState } from '../domain/schema'
import { resolveScene } from '../domain/scene/resolveScene'
import { readPastedRoom } from './roomLink'

export type LoadAnswer = { ok: true; name: string; checks: CheckResult[]; ignored: string[] } | { ok: false; error: string }

/** `window.deskPlanner`, for AI agents that can run code in the page; see llms.txt. */
export interface DeskPlannerApi {
  load(spec: unknown): Promise<LoadAnswer>
}

declare global {
  interface Window {
    deskPlanner?: DeskPlannerApi
  }
}

/** Opens a room spec (an object, JSON text, or a room or share link) and answers with the same checks the panel shows. */
export async function loadRoom(spec: unknown, open: (state: PersistedState) => void): Promise<LoadAnswer> {
  const text = typeof spec === 'string' ? spec : JSON.stringify(spec)
  if (text === undefined) {
    return { ok: false, error: 'give the room spec, as an object or as JSON text' }
  }
  const read = await readPastedRoom(text)
  if (!read.ok) {
    return { ok: false, error: read.reason }
  }
  open(read.state)
  const { layout, person, power } = read.state
  return { ok: true, name: layout.name, checks: runChecks(resolveScene(layout, person), power), ignored: read.ignored }
}
