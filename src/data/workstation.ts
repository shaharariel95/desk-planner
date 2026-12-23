import type { Person, PowerSettings, Vec2, Workstation } from '../domain/model'

export const POWER_PRESETS: Record<Exclude<PowerSettings['preset'], 'custom'>, number> = {
  '230v-16a': 3680,
  '120v-15a': 1800,
}

export const DEFAULT_KEYBOARD = { w: 44, d: 14, h: 3 }
export const DEFAULT_MOUSE = { w: 6, d: 11, h: 4 }

export function defaultWorkstation(id: string, at: Vec2): Workstation {
  return {
    id,
    label: 'Workstation',
    placement: { x: at.x, y: at.y, rotation: 0 },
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
    chair: { w: 50, d: 50, seatHeight: 45 },
    keyboard: { ...DEFAULT_KEYBOARD },
    mouse: { ...DEFAULT_MOUSE },
  }
}

export function defaultPerson(): Person {
  return { stature: 175, seatHeight: 45, eyeHeightOverride: null, eyeBeyondDeskEdge: 10 }
}

export function defaultPower(): PowerSettings {
  return { preset: '230v-16a', ratingW: POWER_PRESETS['230v-16a'] }
}
