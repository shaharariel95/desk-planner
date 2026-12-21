import { describe, expect, it } from 'vitest'
import { demoBefore } from '../domain/checks/testLayouts'
import { presetById } from '../domain/presets/presets'
import type { Action, EditorState } from './actions'
import { HISTORY_LIMIT, historyReducer, initialHistory, MERGE_WINDOW_MS, type History } from './history'
import { initialEditorState } from './reducer'

function start(): History {
  return initialHistory({ ...initialEditorState(), layout: demoBefore() })
}

function edit(h: History, action: Action, at = 0): History {
  return historyReducer(h, { type: 'edit', action, at })
}

const deskOf = (s: EditorState) => s.layout.items.find((i) => i.id === 'desk')!

describe('history', () => {
  it('undoes and redoes a move', () => {
    const moved = edit(start(), { type: 'moveItem', id: 'desk', x: 100, y: 50 })
    expect(deskOf(moved.present).x).toBe(100)
    const undone = historyReducer(moved, { type: 'undo' })
    expect(deskOf(undone.present).x).toBe(137)
    const redone = historyReducer(undone, { type: 'redo' })
    expect(deskOf(redone.present).x).toBe(100)
  })

  it('does not record selection, snap or unit changes', () => {
    let h = start()
    h = edit(h, { type: 'select', id: 'desk' })
    h = edit(h, { type: 'setSnap', patch: { grid: 1 } })
    h = edit(h, { type: 'setUnits', units: 'in' })
    expect(h.past).toHaveLength(0)
    expect(h.present.selectedId).toBe('desk')
    expect(h.present.units).toBe('in')
  })

  it('keeps the current units and snap when undoing an edit', () => {
    let h = edit(start(), { type: 'moveItem', id: 'desk', x: 100, y: 50 })
    h = edit(h, { type: 'setUnits', units: 'in' })
    h = historyReducer(h, { type: 'undo' })
    expect(deskOf(h.present).x).toBe(137)
    expect(h.present.units).toBe('in')
  })

  it('merges three quick updates to the same desk width into one step', () => {
    let h = start()
    h = edit(h, { type: 'updateItem', id: 'desk', patch: { w: 1 } }, 0)
    h = edit(h, { type: 'updateItem', id: 'desk', patch: { w: 15 } }, 300)
    h = edit(h, { type: 'updateItem', id: 'desk', patch: { w: 155 } }, 600)
    expect(h.past).toHaveLength(1)
    expect(deskOf(h.present).w).toBe(155)
    expect(deskOf(historyReducer(h, { type: 'undo' }).present).w).toBe(137)
  })

  it('merges quick typing into one wall length or one corner angle', () => {
    let h = start()
    h = edit(h, { type: 'setWallLength', wall: 'back', length: 30 }, 0)
    h = edit(h, { type: 'setWallLength', wall: 'back', length: 300 }, 300)
    h = edit(h, { type: 'setCornerAngle', wall: 'right', angle: 80 }, 600)
    h = edit(h, { type: 'setCornerAngle', wall: 'right', angle: 85 }, 900)
    expect(h.past).toHaveLength(2)
    h = edit(h, { type: 'setWallLength', wall: 'right', length: 280 }, 1000)
    expect(h.past).toHaveLength(3)
  })

  it('does not merge updates more than a second apart, or to different fields', () => {
    let h = start()
    h = edit(h, { type: 'updateItem', id: 'desk', patch: { w: 150 } }, 0)
    h = edit(h, { type: 'updateItem', id: 'desk', patch: { w: 155 } }, MERGE_WINDOW_MS + 1)
    h = edit(h, { type: 'updateItem', id: 'desk', patch: { d: 80 } }, MERGE_WINDOW_MS + 2)
    expect(h.past).toHaveLength(3)
  })

  it('keeps two quick adds and two quick moves as separate steps', () => {
    let h = start()
    h = edit(h, { type: 'addItem', kind: 'plant', at: { x: 50, y: 150 } }, 0)
    h = edit(h, { type: 'addItem', kind: 'plant', at: { x: 90, y: 150 } }, 100)
    h = edit(h, { type: 'moveItem', id: 'desk', x: 10, y: 0 }, 200)
    h = edit(h, { type: 'moveItem', id: 'desk', x: 20, y: 0 }, 300)
    expect(h.past).toHaveLength(4)
  })

  it('makes typing a layout name one undo step', () => {
    let h = edit(start(), { type: 'startCompare' }, 0)
    for (const [i, name] of ['O', 'Op', 'Opt', 'Option'].entries()) {
      h = edit(h, { type: 'renameLayout', name }, 2000 + i * 200)
    }
    expect(h.present.layout.name).toBe('Option')
    h = historyReducer(h, { type: 'undo' })
    expect(h.present.layout.name).toBe('After')
  })

  it('merges a held arrow key into one step', () => {
    let h = start()
    for (let i = 0; i < 5; i++) {
      h = edit(h, { type: 'nudgeItem', id: 'desk', dx: -1, dy: 0 }, i * 50)
    }
    expect(h.past).toHaveLength(1)
  })

  it('clears redo after a new edit', () => {
    let h = edit(start(), { type: 'moveItem', id: 'desk', x: 100, y: 50 })
    h = historyReducer(h, { type: 'undo' })
    expect(h.future).toHaveLength(1)
    h = edit(h, { type: 'rotateItem', id: 'desk', step: 90 })
    expect(h.future).toHaveLength(0)
  })

  it('one knob drag is one undo step, however long it pauses', () => {
    let h = start()
    const before = deskOf(h.present).rotation
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 10, gesture: 'g1' }, 0)
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 20, gesture: 'g1' }, 2000)
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 30, gesture: 'g1' }, 5000)
    expect(h.past).toHaveLength(1)
    expect(deskOf(historyReducer(h, { type: 'undo' }).present).rotation).toBe(before)
  })

  it('separate drags are separate undo steps', () => {
    let h = start()
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 10, gesture: 'g1' }, 0)
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 20, gesture: 'g2' }, 10)
    expect(h.past).toHaveLength(2)
  })

  it('never merges typed turns', () => {
    let h = start()
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 10 }, 0)
    h = edit(h, { type: 'turnItem', id: 'desk', rotation: 20 }, 10)
    expect(h.past).toHaveLength(2)
  })

  it('one corner drag is one undo step, however long it pauses', () => {
    let h = start()
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: 280, y: 0 }, gesture: 'g' }, 0)
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: 290, y: 0 }, gesture: 'g' }, 2000)
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: 300, y: 0 }, gesture: 'g' }, 5000)
    expect(h.past).toHaveLength(1)
    expect(historyReducer(h, { type: 'undo' }).present.layout.room.corners[1]).toMatchObject({ x: 274, y: 0 })
  })

  it('never merges typed corner moves', () => {
    let h = start()
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: 280, y: 0 } }, 0)
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: 290, y: 0 } }, 10)
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: 300, y: 0 } }, 20)
    expect(h.past).toHaveLength(3)
  })

  it('drops the undo step of a corner drag that Escape put back', () => {
    const h0 = start()
    const right = h0.present.layout.room.corners.find((c) => c.id === 'right')!
    let h = edit(h0, { type: 'moveCorner', id: 'right', to: { x: right.x + 26, y: 10 }, gesture: 'g' })
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: right.x, y: right.y }, gesture: 'g' }, 5000)
    expect(h.past).toHaveLength(0)
    expect(h.present.layout).toEqual(h0.present.layout)
  })

  it('drops the undo step of a knob turn put back to its start', () => {
    let h = start()
    for (const rotation of [15, 30, 0]) {
      h = edit(h, { type: 'turnItem', id: 'desk', rotation, gesture: 'k' })
    }
    expect(h.past).toHaveLength(0)
  })

  it('keeps the earlier undo step when a gesture returns to its start', () => {
    const h0 = start()
    const right = h0.present.layout.room.corners.find((c) => c.id === 'right')!
    let h = edit(h0, { type: 'updateRoom', patch: { height: 260 } })
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: right.x + 26, y: 10 }, gesture: 'g' }, 5000)
    h = edit(h, { type: 'moveCorner', id: 'right', to: { x: right.x, y: right.y }, gesture: 'g' }, 6000)
    expect(h.past).toHaveLength(1)
    expect(h.past[0]!.layout).toEqual(h0.present.layout)
    expect(h.present.layout.room.height).toBe(260)
  })

  it('undo keeps the selected wall only if the restored room has it', () => {
    let h = edit(start(), { type: 'splitWall', wall: 'back' })
    const added = h.present.layout.room.corners[1]!.id
    h = edit(h, { type: 'selectWall', wall: added })
    expect(h.past).toHaveLength(1)
    expect(historyReducer(h, { type: 'undo' }).present.selectedWall).toBeNull()
    h = edit(h, { type: 'selectWall', wall: 'back' })
    expect(historyReducer(h, { type: 'undo' }).present.selectedWall).toBe('back')
  })

  it('merges one wall drag into one undo step, however long it pauses', () => {
    let h = edit(start(), { type: 'moveWall', wall: 'back', through: { x: 0, y: 10 }, gesture: 'w' })
    h = edit(h, { type: 'moveWall', wall: 'back', through: { x: 0, y: 25 }, gesture: 'w' }, 5000)
    expect(h.past).toHaveLength(1)
    expect(h.present.layout.room.corners[0]?.y).toBe(25)
  })

  it('puts a cancelled wall drag back exactly, with no undo step, in a room with a slanted wall', () => {
    const square = demoBefore()
    const slanted = { ...square, room: { ...square.room, corners: square.room.corners.map((c) => (c.id === 'left' ? { ...c, x: -100 } : c)) } }
    let h = initialHistory({ ...initialEditorState(), layout: slanted })
    h = edit(h, { type: 'moveWall', wall: 'back', through: { x: 0, y: 20 }, gesture: 'g' })
    h = edit(h, { type: 'moveWall', wall: 'back', through: { x: 0, y: 37 }, gesture: 'g' })
    h = edit(h, { type: 'cancelGesture', gesture: 'g' })
    expect(h.past).toHaveLength(0)
    expect(h.present.layout).toEqual(slanted)
  })

  it('ignores a cancel for a gesture that recorded nothing', () => {
    const moved = edit(start(), { type: 'moveItem', id: 'desk', x: 100, y: 50 })
    expect(edit(moved, { type: 'cancelGesture', gesture: 'g' })).toBe(moved)
  })

  it('merges arrow-key slides of one mount within a second, like nudges', () => {
    const h0 = start()
    const id = h0.present.layout.openings[0]!.id
    const at = h0.present.layout.openings[0]!.offset
    let h = edit(h0, { type: 'slideMount', id, offset: at - 1 }, 0)
    h = edit(h, { type: 'slideMount', id, offset: at - 2 }, 500)
    expect(h.past).toHaveLength(1)
    h = edit(h, { type: 'slideMount', id, offset: at - 3 }, 500 + MERGE_WINDOW_MS + 1)
    expect(h.past).toHaveLength(2)
  })

  it('merges arrow-key moves of one wall within a second', () => {
    let h = edit(start(), { type: 'moveWall', wall: 'back', through: { x: 0, y: 1 } }, 0)
    h = edit(h, { type: 'moveWall', wall: 'back', through: { x: 0, y: 2 } }, 500)
    expect(h.past).toHaveLength(1)
    h = edit(h, { type: 'moveWall', wall: 'right', through: { x: 273, y: 0 } }, 600)
    expect(h.past).toHaveLength(2)
  })

  it('caps the history at 100 steps', () => {
    let h = start()
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) {
      h = edit(h, { type: 'moveItem', id: 'desk', x: i, y: 0 }, i * (MERGE_WINDOW_MS + 1))
    }
    expect(h.past).toHaveLength(HISTORY_LIMIT)
  })

  it('ignores edits that change nothing', () => {
    const h = edit(start(), { type: 'removeItem', id: 'missing' })
    expect(h.past).toHaveLength(0)
  })

  it('drops the selection when undo removes the selected item', () => {
    let h = edit(start(), { type: 'addItem', kind: 'plant', at: { x: 50, y: 150 } })
    const plant = h.present.layout.items.find((i) => i.kind === 'plant')!
    h = edit(h, { type: 'select', id: plant.id })
    h = historyReducer(h, { type: 'undo' })
    expect(h.present.layout.items.some((i) => i.kind === 'plant')).toBe(false)
    expect(h.present.selectedId).toBeNull()
    h = edit(h, { type: 'select', id: 'desk' })
    h = historyReducer(h, { type: 'redo' })
    expect(h.present.selectedId).toBe('desk')
  })

  it('returns to a single layout when starting a comparison is undone, and does not record the ghost toggle', () => {
    let h = edit(start(), { type: 'startCompare' })
    h = edit(h, { type: 'setGhost', on: false })
    expect(h.past).toHaveLength(1)
    h = historyReducer(h, { type: 'undo' })
    expect(h.present.compare).toBeNull()
    expect(h.present.layout.name).toBe('Before')
  })

  it('undoes a replaced plan in one step, comparison included', () => {
    let h = edit(start(), { type: 'startCompare' })
    const compared = h.present
    h = edit(h, { type: 'replacePlan', layout: presetById('bedroom-office').layout() }, 5000)
    expect(h.present.compare).toBeNull()
    h = historyReducer(h, { type: 'undo' })
    expect(h.present.layout).toEqual(compared.layout)
    expect(h.present.compare).toEqual(compared.compare)
  })
})
