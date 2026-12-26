import { describe, expect, it } from 'vitest'
import { runChecks } from './checks/runChecks'
import { distinctLabels } from './labels'
import { resolveScene } from './scene/resolveScene'
import { expandSpec } from './spec/expandSpec'

function layoutOf(spec: object) {
  const made = expandSpec(spec)
  if (!made.ok) {
    throw new Error(made.error)
  }
  return made.layout
}

const room = { width: 600, depth: 600 }

describe('distinctLabels', () => {
  it('numbers things that share a name and leaves the others alone', () => {
    const items = [
      { id: 'a', kind: 'armchair', wall: 'back' },
      { id: 'b', kind: 'bed', wall: 'left' },
      { id: 'c', kind: 'armchair', wall: 'right' },
    ]
    expect(Object.fromEntries(distinctLabels(layoutOf({ room, items })))).toEqual({ a: 'Armchair 1', b: 'Double bed', c: 'Armchair 2' })
  })

  it("skips a number that is someone's own name", () => {
    const items = [
      { id: 'a', kind: 'plant', wall: 'back' },
      { id: 'b', kind: 'plant', wall: 'left' },
      { id: 'c', kind: 'plant', label: 'Plant 2', wall: 'right' },
    ]
    expect([...distinctLabels(layoutOf({ room, items })).values()]).toEqual(['Plant 1', 'Plant 3', 'Plant 2'])
  })

  it('makes a check say which of five armchairs it means', () => {
    const items = [0, 100, 200, 300, 540].map((at) => ({ kind: 'armchair', wall: 'back', at }))
    const failed = runChecks(resolveScene(layoutOf({ room, items }))).filter((c) => c.status === 'fail')
    expect(failed.map((c) => c.title)).toEqual(['Armchair 5 is outside the room'])
    expect(failed[0]!.involves).toEqual(['armchair-5'])
  })
})
