import { describe, expect, it } from 'vitest'
import { demoAfter, demoAfterWs, demoBefore, demoBeforeWs, testItem } from '../checks/testLayouts'
import { describeChange, diffLayouts } from './diff'

describe('diffLayouts', () => {
  it('reports nothing for identical layouts', () => {
    expect(diffLayouts(demoAfterWs(), demoAfterWs())).toEqual([])
  })

  it('reports an item removed and one added', () => {
    const before = demoBefore()
    const after = { ...before, items: [before.items[1]!, testItem({ id: 'plant', kind: 'plant', label: 'Plant' })] }
    expect(diffLayouts(before, after)).toEqual([
      { kind: 'removed', id: 'drawer', label: 'Drawer unit' },
      { kind: 'added', id: 'plant', label: 'Plant' },
    ])
  })

  it('reports a workstation moved and resized', () => {
    const changes = diffLayouts(demoBeforeWs(), demoAfterWs())
    expect(changes).toContainEqual({ kind: 'moved', id: 'ws', label: 'Workstation', dx: -18, dy: 0, rotated: false })
    expect(changes).toContainEqual({
      kind: 'resized',
      id: 'ws',
      label: 'Workstation',
      from: { w: 137, d: 60, h: 74 },
      to: { w: 155, d: 80, h: 74 },
    })
  })

  it('reports a rotation as moved, rotated', () => {
    const before = demoBefore()
    const after = { ...before, items: before.items.map((i) => (i.id === 'drawer' ? { ...i, rotation: 90 as const } : i)) }
    expect(diffLayouts(before, after)).toEqual([{ kind: 'moved', id: 'drawer', label: 'Drawer unit', dx: 0, dy: 0, rotated: true }])
  })

  it('reports a room resize and a changed door', () => {
    const before = demoBefore()
    const door = before.openings[0]!
    const after = { ...before, room: { ...before.room, width: 300 }, openings: [{ ...door, offset: 150 }] }
    expect(diffLayouts(before, after)).toEqual([
      { kind: 'room', from: { w: 274, d: 300, h: 250 }, to: { w: 300, d: 300, h: 250 } },
      { kind: 'opening', id: 'door', label: 'Door on the left wall' },
    ])
  })

  it('counts two new monitor arms between the demo before and after', () => {
    const changes = diffLayouts(demoBeforeWs(), demoAfterWs())
    expect(changes).toContainEqual({ kind: 'gear', label: 'monitor arm', count: 2 })
    expect(changes.filter((c) => c.kind === 'gear')).toHaveLength(1)
  })

  it('reports changes inside a workstation that keep its size and place', () => {
    const before = demoAfterWs()
    const ws = before.workstations[0]!
    const after = {
      ...before,
      workstations: [{ ...ws, monitors: ws.monitors.slice(1), computers: [], desk: { ...ws.desk, material: 'plywood' as const } }],
    }
    expect(diffLayouts(before, after)).toEqual([
      { kind: 'setup', id: 'ws', label: 'Workstation', parts: ['desk', 'monitors', 'computers'] },
    ])
  })

  it('reports the desk item moving and growing between the simple demos', () => {
    expect(diffLayouts(demoBefore(), demoAfter())).toEqual([
      { kind: 'removed', id: 'drawer', label: 'Drawer unit' },
      { kind: 'moved', id: 'desk', label: 'Desk', dx: -18, dy: 0, rotated: false },
      { kind: 'resized', id: 'desk', label: 'Desk', from: { w: 137, d: 60, h: 74 }, to: { w: 155, d: 80, h: 74 } },
    ])
  })
})

describe('describeChange', () => {
  it('describes a move in plain words, in cm and in inches', () => {
    const move = { kind: 'moved', id: 'desk', label: 'Desk', dx: 40, dy: 10, rotated: false } as const
    expect(describeChange(move, 'cm')).toBe('Moved Desk 40 cm right and 10 cm towards the front.')
    expect(describeChange(move, 'in')).toBe('Moved Desk 16″ right and 4″ towards the front.')
    expect(describeChange({ ...move, dx: -5, dy: 0, rotated: true }, 'cm')).toBe('Moved Desk 5 cm left, and turned it.')
    expect(describeChange({ ...move, dx: 0, dy: 0, rotated: true }, 'cm')).toBe('Turned Desk.')
  })

  it('describes the other kinds of change', () => {
    expect(describeChange({ kind: 'added', id: 'p', label: 'Plant' }, 'cm')).toBe('Added: Plant.')
    expect(describeChange({ kind: 'removed', id: 'p', label: 'Plant' }, 'cm')).toBe('Removed: Plant.')
    expect(describeChange({ kind: 'resized', id: 'd', label: 'Desk', from: { w: 137, d: 60, h: 74 }, to: { w: 155, d: 80, h: 74 } }, 'cm')).toBe(
      'Resized Desk from 137 cm × 60 cm × 74 cm to 155 cm × 80 cm × 74 cm.',
    )
    expect(describeChange({ kind: 'room', from: { w: 274, d: 300, h: 250 }, to: { w: 300, d: 300, h: 250 } }, 'cm')).toBe(
      'Resized the room from 274 cm × 300 cm × 250 cm to 300 cm × 300 cm × 250 cm.',
    )
    expect(describeChange({ kind: 'opening', id: 'door', label: 'Door on the left wall' }, 'cm')).toBe('Changed the door on the left wall.')
    expect(describeChange({ kind: 'setup', id: 'ws', label: 'Workstation', parts: ['desk', 'monitors', 'computers'] }, 'cm')).toBe(
      'Changed Workstation: desk, monitors and computers.',
    )
    expect(describeChange({ kind: 'setup', id: 'ws', label: 'Workstation', parts: ['chair'] }, 'cm')).toBe('Changed Workstation: chair.')
    expect(describeChange({ kind: 'gear', label: 'monitor arm', count: 2 }, 'cm')).toBe('New: 2 monitor arms.')
    expect(describeChange({ kind: 'gear', label: 'monitor stand', count: 1 }, 'cm')).toBe('New: 1 monitor stand.')
  })
})
