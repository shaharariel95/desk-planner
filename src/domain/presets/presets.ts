import { defaultWorkstation } from '../../data/workstation'
import { blankLayout, type FurnitureItem, type Layout, type Opening, type Workstation } from '../model'
import { rectRoom } from '../walls'

export interface Preset {
  id: 'small-office-before' | 'small-office-after' | 'bedroom-office' | 'l-shaped-study' | 'blank'
  title: string
  description: string
  layout: () => Layout
}

function item(patch: Omit<FurnitureItem, 'rotation'> & { rotation?: FurnitureItem['rotation'] }): FurnitureItem {
  return { rotation: 0, ...patch }
}

const officeDoor: Opening = { kind: 'door', id: 'door', wall: 'left', offset: 202, width: 98, height: 200, hinge: 'end', swing: 'in' }

function officeWallItems(): FurnitureItem[] {
  return [
    item({ id: 'shelf', kind: 'wall-shelf', label: 'Shelf', layer: 'wall', x: 165, y: 0, w: 85, d: 25, h: 3, wall: { wall: 'back', offset: 165, z: 155 } }),
    item({ id: 'coats', kind: 'wall-shelf', label: 'Coats', layer: 'wall', x: 0, y: 160, w: 40, d: 15, h: 90, wall: { wall: 'left', offset: 100, z: 100 } }),
  ]
}

function office(id: string, name: string, items: FurnitureItem[], ws: Workstation): Layout {
  return {
    id,
    name,
    room: rectRoom(274, 300, 250),
    openings: [officeDoor],
    wallFeatures: [],
    items: [...items, ...officeWallItems()],
    workstations: [ws],
  }
}

function smallOfficeBefore(): Layout {
  const ws: Workstation = {
    ...defaultWorkstation('ws', { x: 137, y: 0 }),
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
      {
        id: 'm24',
        custom: {
          label: '24″ monitor',
          diagonalIn: 24,
          width: 55,
          panelHeight: 33,
          depthNoStand: 5,
          weightNoStand: 4,
          stand: { baseD: 20, minTop: 40, maxTop: 52, weight: 2 },
          inputs: ['hdmi-1.4'],
          resolution: [1920, 1080],
          maxRefresh: 60,
          typicalWatts: 25,
        },
        mount: 'stand',
        orientation: 'landscape',
      },
      {
        id: 'm27',
        custom: {
          label: '27″ monitor',
          diagonalIn: 27,
          width: 61,
          panelHeight: 33,
          depthNoStand: 5,
          weightNoStand: 4,
          stand: { baseD: 20, minTop: 40, maxTop: 52, weight: 2 },
          inputs: ['hdmi-1.4'],
          resolution: [1920, 1080],
          maxRefresh: 60,
          typicalWatts: 25,
        },
        mount: 'stand',
        orientation: 'landscape',
      },
    ],
    monitorGroup: { centreOffset: -19.5, setback: 15 },
    computers: [{ id: 'pc', kind: 'tower', label: 'Tower', w: 20, d: 45, h: 45, place: 'desk-right' }],
  }
  const drawer = item({ id: 'drawer', kind: 'drawer-unit', label: 'Drawer unit', layer: 'floor', x: 97, y: 0, w: 40, d: 38, h: 56 })
  return office('small-office-before', 'Small office, before', [drawer], ws)
}

function smallOfficeAfter(): Layout {
  const ws: Workstation = {
    ...defaultWorkstation('ws', { x: 119, y: 0 }),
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
    computers: [
      { id: 't1', kind: 'tower', label: 'Tower 1', w: 22, d: 47, h: 48, place: 'under-right' },
      { id: 't2', kind: 'tower', label: 'Tower 2', w: 22, d: 47, h: 48, place: 'under-right' },
      { id: 'lap', kind: 'laptop', label: 'Laptop', w: 31, d: 22, h: 2, place: 'desk-right', laptopMode: 'closed-vertical' },
    ],
  }
  return office('small-office-after', 'Small office, after', [], ws)
}

function bedroomOffice(): Layout {
  const ws: Workstation = {
    ...defaultWorkstation('ws', { x: 190, y: 0 }),
    label: 'Desk',
    desk: {
      shape: 'rect',
      width: 100,
      depth: 70,
      thickness: 2.5,
      height: 74,
      material: 'plywood',
      legs: { type: 'frame', width: 5, depth: 65, insetFromEnds: 3, offsetFromBack: 2.5 },
    },
    monitors: [{ id: 'm', catalogueId: 'asus-pa248qv', mount: 'stand', orientation: 'landscape' }],
    computers: [{ id: 'lap', kind: 'laptop', label: 'Laptop', w: 31, d: 22, h: 2, place: 'desk-right', laptopMode: 'closed-vertical' }],
  }
  return {
    id: 'bedroom-office',
    name: 'Bedroom office',
    room: rectRoom(360, 320, 250),
    openings: [
      { kind: 'door', id: 'door', wall: 'front', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' },
      { kind: 'window', id: 'window', wall: 'left', offset: 60, width: 120, sill: 90, height: 120 },
    ],
    wallFeatures: [],
    items: [
      item({ id: 'bed', kind: 'bed-double', label: 'Double bed', layer: 'floor', x: 0, y: 0, w: 140, d: 200, h: 50 }),
      item({ id: 'nightstand', kind: 'nightstand', label: 'Nightstand', layer: 'floor', x: 140, y: 0, w: 45, d: 40, h: 55 }),
      item({ id: 'wardrobe', kind: 'wardrobe', label: 'Wardrobe', layer: 'floor', x: 300, y: 100, w: 100, d: 60, h: 200, rotation: 90 }),
    ],
    workstations: [ws],
  }
}

function lShapedStudy(): Layout {
  const ws: Workstation = {
    ...defaultWorkstation('ws', { x: 290, y: 0 }),
    label: 'Desk',
    desk: {
      shape: 'rect',
      width: 120,
      depth: 70,
      thickness: 2.5,
      height: 74,
      material: 'plywood',
      legs: { type: 'frame', width: 5, depth: 65, insetFromEnds: 3, offsetFromBack: 2.5 },
    },
    monitors: [{ id: 'm', catalogueId: 'dell-u2724d', mount: 'stand', orientation: 'landscape' }],
    computers: [{ id: 'pc', kind: 'tower', label: 'Tower', w: 20, d: 45, h: 45, place: 'under-right' }],
  }
  return {
    id: 'l-shaped-study',
    name: 'L-shaped study',
    room: {
      corners: [
        { id: 'back', name: 'Back wall', x: 0, y: 0 },
        { id: 'right', name: 'Right wall', x: 420, y: 0 },
        { id: 'c2', name: 'Wall 3', x: 420, y: 200 },
        { id: 'c3', name: 'Wall 4', x: 250, y: 200 },
        { id: 'front', name: 'Front wall', x: 250, y: 360 },
        { id: 'left', name: 'Left wall', x: 0, y: 360 },
      ],
      height: 250,
    },
    openings: [
      { kind: 'door', id: 'door', wall: 'front', offset: 30, width: 80, height: 200, hinge: 'start', swing: 'in' },
      { kind: 'window', id: 'window', wall: 'right', offset: 40, width: 120, sill: 90, height: 120 },
    ],
    wallFeatures: [],
    items: [
      item({ id: 'books', kind: 'bookshelf', label: 'Bookshelf', layer: 'floor', x: 20, y: 0, w: 80, d: 30, h: 180 }),
      item({ id: 'chair', kind: 'armchair', label: 'Armchair', layer: 'floor', x: 30, y: 240, w: 80, d: 85, h: 90 }),
    ],
    workstations: [ws],
  }
}

export const PRESETS: readonly Preset[] = [
  { id: 'blank', title: 'Blank room', description: 'An empty room with one door, to draw your own from scratch.', layout: blankLayout },
  {
    id: 'small-office-before',
    title: 'Small office, before',
    description: 'A small office where the door hits a drawer unit and a monitor sticks out past the desk. The room depth is assumed.',
    layout: smallOfficeBefore,
  },
  {
    id: 'small-office-after',
    title: 'Small office, after',
    description: 'The same office reworked: a deeper desk moved clear of the door, two monitors on an arm and both towers under the desk. The room depth is assumed.',
    layout: smallOfficeAfter,
  },
  {
    id: 'bedroom-office',
    title: 'Bedroom office',
    description: 'A bedroom with a double bed, a wardrobe and a compact desk beside the bed.',
    layout: bedroomOffice,
  },
  {
    id: 'l-shaped-study',
    title: 'L-shaped study',
    description: 'A study with walls in an L: a desk along the long back wall and a reading corner in the short arm by the door.',
    layout: lShapedStudy,
  },
]

export function presetById(id: Preset['id']): Preset {
  const preset = PRESETS.find((p) => p.id === id)
  if (!preset) {
    throw new Error(`Unknown preset: ${id}`)
  }
  return preset
}
