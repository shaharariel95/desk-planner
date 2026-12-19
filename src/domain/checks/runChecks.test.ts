import { describe, expect, it } from 'vitest'
import { resolveScene } from '../scene/resolveScene'
import { runChecks } from './runChecks'
import { demoBefore } from './testLayouts'

describe('runChecks', () => {
  it('returns door, collision, walkway and clearance results in a stable order', () => {
    const ids = runChecks(resolveScene(demoBefore())).map((c) => c.id.split(':')[0])
    expect(ids).toEqual(['door-swing', 'door-passage', 'collisions', 'front-clearance'])
  })
})
