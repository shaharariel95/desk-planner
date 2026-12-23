import type { FurnitureItem, Layout, MonitorSpec, Opening, Room, Workstation } from '../model'
import { presetById } from '../presets/presets'
import { rectRoom } from '../walls'

/** An L: the front-right quarter of a 300 × 300 room is missing; `c3` is the inner wall at x = 150. */
export function lRoom(): Room {
  return {
    corners: [
      { id: 'c0', name: 'Back wall', x: 0, y: 0 },
      { id: 'c1', name: 'Right wall', x: 300, y: 0 },
      { id: 'c2', name: 'Wall 3', x: 300, y: 150 },
      { id: 'c3', name: 'Wall 4', x: 150, y: 150 },
      { id: 'c4', name: 'Front wall', x: 150, y: 300 },
      { id: 'c5', name: 'Left wall', x: 0, y: 300 },
    ],
    height: 250,
  }
}

export function customMonitor(label: string, diagonalIn: number, width: number): MonitorSpec {
  return {
    label,
    diagonalIn,
    width,
    panelHeight: 33,
    depthNoStand: 5,
    weightNoStand: 4,
    stand: { baseD: 20, minTop: 40, maxTop: 52, weight: 2 },
    inputs: ['hdmi-1.4'],
    resolution: [1920, 1080],
    maxRefresh: 60,
    typicalWatts: 25,
  }
}

export function testWorkstation(patch: Partial<Workstation> = {}): Workstation {
  return {
    id: 'ws',
    label: 'Workstation',
    placement: { x: 0, y: 0, rotation: 0 },
    desk: {
      shape: 'rect',
      width: 140,
      depth: 70,
      thickness: 2.5,
      height: 74,
      material: 'chipboard',
      legs: { type: 'frame', width: 6, depth: 60, insetFromEnds: 5, offsetFromBack: 5 },
    },
    monitors: [],
    monitorGroup: { centreOffset: 0, setback: 15 },
    computers: [],
    underDesk: [],
    chair: null,
    keyboard: null,
    mouse: null,
    ...patch,
  }
}

export function demoBeforeWs(): Layout {
  return presetById('small-office-before').layout()
}

export function demoAfterWs(): Layout {
  return presetById('small-office-after').layout()
}

export function testItem(patch: Partial<FurnitureItem> & { id: string }): FurnitureItem {
  return { kind: 'wardrobe', label: patch.id, layer: 'floor', x: 0, y: 0, rotation: 0, w: 10, d: 10, h: 100, ...patch }
}

const demoDoor: Opening = { kind: 'door', id: 'door', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'in' }

export function demoBefore(): Layout {
  return {
    id: 'before',
    name: 'Before',
    room: rectRoom(274, 300, 250),
    openings: [demoDoor],
    wallFeatures: [],
    workstations: [],
    items: [
      testItem({ id: 'drawer', kind: 'drawer-unit', label: 'Drawer unit', x: 97, y: 0, w: 40, d: 38, h: 56 }),
      testItem({ id: 'desk', kind: 'nightstand', label: 'Desk', x: 137, y: 0, w: 137, d: 60, h: 74 }),
    ],
  }
}

export function demoAfter(): Layout {
  return {
    ...demoBefore(),
    id: 'after',
    name: 'After',
    items: [testItem({ id: 'desk', kind: 'nightstand', label: 'Desk', x: 119, y: 0, w: 155, d: 80, h: 74 })],
  }
}

/** A 300 cm square room with a 180 cm patio door on the back wall, 60 cm from the left corner. */
export function patioRoom(opens: 'start' | 'end', items: FurnitureItem[] = []): Layout {
  return {
    id: 'patio',
    name: 'Patio',
    room: rectRoom(300, 300, 250),
    openings: [{ kind: 'patio', id: 'patio', wall: 'back', offset: 60, width: 180, height: 210, opens }],
    wallFeatures: [],
    items,
    workstations: [],
  }
}

export function corridorRoom(items: FurnitureItem[]): Layout {
  return {
    id: 'corridor',
    name: 'Corridor',
    room: rectRoom(300, 300, 250),
    openings: [{ kind: 'door', id: 'door', wall: 'front', offset: 110, width: 80, height: 200, hinge: 'start', swing: 'out' }],
    wallFeatures: [],
    items,
    workstations: [],
  }
}
