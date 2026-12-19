import { seatedEyeHeight, viewingDistance } from '../ergonomics'
import type { Person } from '../model'
import type { Scene, SceneMonitor, SceneWorkstation } from '../scene/types'
import { round } from './labels'
import {
  LARGE_SCREEN_IN,
  SCREEN_TOP_BELOW_EYE_MAX,
  VIEWING_MAX,
  VIEWING_MAX_LARGE,
  VIEWING_MIN,
  VIEWING_MIN_LARGE,
} from './thresholds'
import type { CheckResult } from './types'

function viewingCheck(ws: SceneWorkstation, m: SceneMonitor, name: string, person: Person): CheckResult {
  const large = m.diagonalIn >= LARGE_SCREEN_IN
  const min = large ? VIEWING_MIN_LARGE : VIEWING_MIN
  const max = large ? VIEWING_MAX_LARGE : VIEWING_MAX
  const value = viewingDistance(ws, m, person)
  const inside = value >= min && value <= max
  const advice = value < min ? 'closer than' : 'further than'
  return {
    id: `viewing:${ws.id}:${m.id}`,
    title: `${name}: viewing distance`,
    status: inside ? 'pass' : 'warn',
    value,
    unit: 'cm',
    threshold: `${min}–${max} cm`,
    message: inside
      ? `Your eyes are ${value} cm from the screen.`
      : `Your eyes are ${value} cm from the screen, ${advice} the ${min}–${max} cm suggested for a ${m.diagonalIn}″ screen.`,
    involves: [ws.id],
  }
}

function screenHeightCheck(ws: SceneWorkstation, m: SceneMonitor, name: string, eye: number): CheckResult {
  const bandLow = eye - SCREEN_TOP_BELOW_EYE_MAX
  const band = `${round(bandLow)}–${round(eye)} cm`
  const base = {
    id: `screen-height:${ws.id}:${m.id}`,
    title: `${name}: screen height`,
    unit: 'cm' as const,
    threshold: `top at eye height or up to ${SCREEN_TOP_BELOW_EYE_MAX} cm below`,
    involves: [ws.id],
  }
  if (!m.stand) {
    return {
      ...base,
      status: 'pass',
      value: null,
      message: `On an arm: set the top of the screen between ${band} from the floor.`,
    }
  }
  const panelAboveStand = Math.max(0, m.panel.h - m.stand.minTop)
  const lowest = ws.desk.minTopZ + m.stand.minTop + panelAboveStand
  const highest = ws.desk.maxTopZ + m.stand.maxTop + panelAboveStand
  const assumed = m.standAssumed ? ' The stand range is assumed: no stand figures were entered.' : ''
  if (lowest > eye) {
    return {
      ...base,
      status: 'warn',
      value: round(lowest - eye, 1),
      message: `Top of the screen is ${round(lowest - eye, 1)} cm above eye height at its lowest setting.${assumed}`,
    }
  }
  if (highest < bandLow) {
    return {
      ...base,
      status: 'warn',
      value: round(eye - highest, 1),
      message: `The stand puts the top of the screen at ${round(lowest)}–${round(highest)} cm; eye height is ${round(eye)} cm.${assumed}`,
    }
  }
  return {
    ...base,
    status: 'pass',
    value: 0,
    message: `Set the top of the screen between ${band} from the floor.${assumed}`,
  }
}

export function ergonomicsChecks(scene: Scene): CheckResult[] {
  const eye = seatedEyeHeight(scene.person)
  return scene.workstations.flatMap((ws) =>
    ws.monitors.flatMap((m, i) => {
      const name = `${ws.label}, monitor ${i + 1}`
      return [viewingCheck(ws, m, name, scene.person), screenHeightCheck(ws, m, name, eye)]
    }),
  )
}
