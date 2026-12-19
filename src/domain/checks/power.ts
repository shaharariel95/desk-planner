import type { PowerSettings } from '../model'
import type { LocalPart, Scene } from '../scene/types'
import { round } from './labels'
import { DEFAULT_WATTS, POWER_FAIL, POWER_WARN } from './thresholds'
import type { CheckResult, CheckStatus } from './types'

function partWatts(p: LocalPart): number {
  if (p.watts !== undefined) {
    return p.watts
  }
  if (p.role === 'tower' || p.role === 'mini' || p.role === 'laptop') {
    return DEFAULT_WATTS[p.role]
  }
  return 0
}

export function powerChecks(scene: Scene, power: PowerSettings): CheckResult[] {
  const watts = round(
    scene.workstations.reduce((sum, ws) => sum + ws.parts.reduce((s, p) => s + partWatts(p), 0), 0),
    1,
  )
  const share = watts / power.ratingW
  let status: CheckStatus = 'pass'
  if (share >= POWER_FAIL) {
    status = 'fail'
  } else if (share >= POWER_WARN) {
    status = 'warn'
  }
  return [
    {
      id: 'power',
      title: 'Power draw',
      status,
      value: watts,
      unit: 'W',
      threshold: `under ${Math.round(POWER_WARN * 100)}% of ${power.ratingW} W`,
      message: `The desk draws about ${watts} W, ${Math.round(share * 100)}% of the ${power.ratingW} W circuit.`,
      involves: scene.workstations.map((ws) => ws.id),
    },
  ]
}
