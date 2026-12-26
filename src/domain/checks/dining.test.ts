import { describe, expect, it } from 'vitest'
import { resolveScene } from '../scene/resolveScene'
import { expandSpec } from '../spec/expandSpec'
import { collisionChecks } from './collisions'

/** Titles of the overlaps around a 120 × 80 table whose back edge is at y = 160. */
function overlaps(items: object[], table = 'table'): string[] {
  const made = expandSpec({ room: { width: 400, depth: 400 }, items: [{ kind: table, x: 200, y: 200 }, ...items] })
  const layout = made.ok ? made.layout : expect.fail(made.error)
  return collisionChecks(resolveScene(layout))
    .filter((c) => c.status === 'fail')
    .map((c) => c.title)
}

const chair = (tuck: number) => ({ kind: 'dining-chair', x: 200, y: 160 + tuck - 25 })

describe('dining chairs at a table', () => {
  it('may slide under it up to the backrest', () => {
    expect(overlaps([chair(0)])).toEqual([])
    expect(overlaps([chair(35)])).toEqual([])
    expect(overlaps([{ kind: 'dining-chair', x: 200, y: 150 }], 'round-table')).toEqual([])
  })

  it('may not stand in the table, or in each other', () => {
    expect(overlaps([{ kind: 'dining-chair', x: 200, y: 200 }])).toEqual(['Table overlaps Dining chair'])
    expect(overlaps([chair(20), { ...chair(20), x: 220 }])).toEqual(['Dining chair 1 overlaps Dining chair 2'])
  })

  it('still counts anything else under a table as an overlap', () => {
    expect(overlaps([{ kind: 'armchair', x: 200, y: 140 }])).toEqual(['Table overlaps Armchair'])
  })
})
