import { describe, expect, it } from 'vitest'
import { sweepDoor } from './doorSweep'

const base = { hinge: { x: 0, y: 0 }, closedDir: { x: 0, y: 1 }, openDir: { x: 1, y: 0 }, length: 98 }

describe('sweepDoor', () => {
  it('stops on the drawer unit at asin(97/98)', () => {
    const r = sweepDoor({ ...base, obstacles: [{ id: 'drawer', box: { x: 97, y: 0, w: 40, d: 38 } }] })
    expect(r.maxAngle).toBeCloseTo(81.81, 1)
    expect(r.blockerId).toBe('drawer')
    expect(r.contact?.y).toBeCloseTo(13.96, 1)
  })

  it('opens fully when the desk is beyond the leaf', () => {
    expect(sweepDoor({ ...base, obstacles: [{ id: 'desk', box: { x: 119, y: 0, w: 155, d: 80 } }] }).maxAngle).toBe(90)
  })

  it('opens fully with no obstacles', () => {
    expect(sweepDoor({ ...base, obstacles: [] })).toEqual({ maxAngle: 90, blockerId: null, contact: null })
  })

  it('is blocked at 0 when something stands on the closed leaf path', () => {
    const r = sweepDoor({ ...base, obstacles: [{ id: 'box', box: { x: 0, y: 40, w: 30, d: 30 } }] })
    expect(r.maxAngle).toBe(0)
    expect(r.blockerId).toBe('box')
  })

  it('finds the first box corner hit by the leaf body', () => {
    const r = sweepDoor({ ...base, obstacles: [{ id: 'c', box: { x: 40, y: 40, w: 30, d: 30 } }] })
    expect(r.maxAngle).toBeCloseTo(29.74, 1)
  })

  it('is not blocked by an item standing flush beside the hinge', () => {
    const r = sweepDoor({ ...base, obstacles: [{ id: 'w', box: { x: -60, y: -20, w: 60, d: 20 } }] })
    expect(r.maxAngle).toBe(90)
  })

  it('is not blocked by an item flush against the latch side of the doorway', () => {
    const r = sweepDoor({ ...base, obstacles: [{ id: 'w', box: { x: -60, y: 98, w: 60, d: 100 } }] })
    expect(r.maxAngle).toBe(90)
  })

  it('ignores obstacles behind the hinge side of the sweep', () => {
    const r = sweepDoor({ ...base, obstacles: [{ id: 'far', box: { x: 10, y: 120, w: 30, d: 30 } }] })
    expect(r.maxAngle).toBe(90)
  })
})
