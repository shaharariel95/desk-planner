import type { FurnitureItem, Layout, MonitorSpec, Opening, Workstation } from '../model'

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
    ...patch,
  }
}

/** The author's room before: 137 × 60 desk with 16 cm frame legs, a 24″ and a 27″ on stands, a tower on the desk. */
export function demoBeforeWs(): Layout {
  const before = demoBefore()
  return {
    ...before,
    items: before.items.filter((i) => i.id !== 'desk'),
    workstations: [
      testWorkstation({
        id: 'ws',
        placement: { x: 137, y: 0, rotation: 0 },
        desk: {
          shape: 'rect',
          width: 137,
          depth: 60,
          thickness: 2.5,
          height: 74,
          material: 'chipboard',
          legs: { type: 'frame', width: 16, depth: 55, insetFromEnds: 0, offsetFromBack: 2.5 },
        },
        monitors: [
          { id: 'm24', custom: customMonitor('24″ monitor', 24, 55), mount: 'stand', orientation: 'landscape' },
          { id: 'm27', custom: customMonitor('27″ monitor', 27, 61), mount: 'stand', orientation: 'landscape' },
        ],
        monitorGroup: { centreOffset: -19.5, setback: 15 },
        computers: [{ id: 'pc', kind: 'tower', label: 'Tower', w: 20, d: 45, h: 45, place: 'desk-right' }],
        chair: { w: 50, d: 50, seatHeight: 45 },
      }),
    ],
  }
}

/** The author's room after: 155 × 80 desk pushed right, 2 × U2724D on an arm, two towers under the right end. */
export function demoAfterWs(): Layout {
  const after = demoAfter()
  return {
    ...after,
    items: [],
    workstations: [
      testWorkstation({
        id: 'ws',
        placement: { x: 119, y: 0, rotation: 0 },
        desk: {
          shape: 'rect',
          width: 155,
          depth: 80,
          thickness: 2.5,
          height: 74,
          material: 'chipboard',
          legs: { type: 'frame', width: 6, depth: 70, insetFromEnds: 10, offsetFromBack: 5 },
        },
        monitors: [
          { id: 'mL', catalogueId: 'dell-u2724d', mount: 'arm', orientation: 'landscape' },
          { id: 'mR', catalogueId: 'dell-u2724d', mount: 'arm', orientation: 'landscape' },
        ],
        monitorGroup: { centreOffset: 0, setback: 15 },
        computers: [
          { id: 't1', kind: 'tower', label: 'Tower 1', w: 22, d: 47, h: 48, place: 'under-right' },
          { id: 't2', kind: 'tower', label: 'Tower 2', w: 22, d: 47, h: 48, place: 'under-right' },
          { id: 'lap', kind: 'laptop', label: 'Laptop', w: 31, d: 22, h: 2, place: 'desk-right', laptopMode: 'closed-vertical' },
        ],
        chair: { w: 50, d: 50, seatHeight: 45 },
      }),
    ],
  }
}

export function testItem(patch: Partial<FurnitureItem> & { id: string }): FurnitureItem {
  return { kind: 'wardrobe', label: patch.id, layer: 'floor', x: 0, y: 0, rotation: 0, w: 10, d: 10, h: 100, ...patch }
}

const demoDoor: Opening = { kind: 'door', id: 'door', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'in' }

export function demoBefore(): Layout {
  return {
    id: 'before',
    name: 'Before',
    room: { width: 274, depth: 300, height: 250 },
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

export function corridorRoom(items: FurnitureItem[]): Layout {
  return {
    id: 'corridor',
    name: 'Corridor',
    room: { width: 300, depth: 300, height: 250 },
    openings: [{ kind: 'door', id: 'door', wall: 'front', offset: 110, width: 80, height: 200, hinge: 'start', swing: 'out' }],
    wallFeatures: [],
    items,
    workstations: [],
  }
}
