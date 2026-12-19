import type { FurnitureItem, Layout, Opening } from '../model'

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
      testItem({ id: 'drawer', label: 'Drawer unit', x: 97, y: 0, w: 40, d: 38, h: 56 }),
      testItem({ id: 'desk', label: 'Desk', x: 137, y: 0, w: 137, d: 60, h: 74 }),
    ],
  }
}

export function demoAfter(): Layout {
  return {
    ...demoBefore(),
    id: 'after',
    name: 'After',
    items: [testItem({ id: 'desk', label: 'Desk', x: 119, y: 0, w: 155, d: 80, h: 74 })],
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
