import type { DeskMaterial } from '../model'
import type { Scene, SceneWorkstation } from '../scene/types'
import { round } from './labels'
import { ARM_KG, SAG_LIMITS } from './thresholds'
import type { CheckResult } from './types'

function deskLoad(ws: SceneWorkstation): number {
  const monitors = ws.monitors.reduce((sum, m) => sum + m.kg + (m.mount === 'arm' ? ARM_KG : 0), 0)
  const laptops = ws.parts
    .filter((p) => p.role === 'laptop' && p.box.z >= ws.desk.topZ)
    .reduce((sum, p) => sum + (p.kg ?? 0), 0)
  return monitors + laptops
}

function longestSpan(ws: SceneWorkstation): number {
  const supports = [...ws.supports].sort((a, b) => a - b)
  let longest = 0
  for (let i = 1; i < supports.length; i++) {
    longest = Math.max(longest, (supports[i] ?? 0) - (supports[i - 1] ?? 0))
  }
  return longest
}

function sags(material: DeskMaterial, kg: number, span: number): boolean {
  const limit = SAG_LIMITS[material]
  return span > limit.span && kg > limit.kg
}

function remedy(kg: number, span: number, shortSpan: number): string {
  const stronger = (['plywood', 'steel-frame'] as const).filter((m) => !sags(m, kg, span))
  return `A ${stronger.join(' or ')} top would carry it, or legs no more than ${shortSpan} cm apart.`
}

export function loadChecks(scene: Scene): CheckResult[] {
  return scene.workstations.map((ws) => {
    const kg = round(deskLoad(ws), 1)
    const span = round(longestSpan(ws), 1)
    const limit = SAG_LIMITS[ws.desk.material]
    const risky = sags(ws.desk.material, kg, span)
    const spanText = Number.isFinite(limit.span) ? `spans over ${limit.span} cm` : 'any span'
    return {
      id: `load:${ws.id}`,
      title: `${ws.label}: desk top load`,
      status: risky ? 'warn' : 'pass',
      value: kg,
      unit: 'kg',
      threshold: `up to ${limit.kg} kg on ${ws.desk.material} ${spanText} (rule of thumb, not engineering)`,
      message: risky
        ? `${kg} kg on a ${span} cm ${ws.desk.material} span may make the top sag over time. ${remedy(kg, span, limit.span)}`
        : `${kg} kg on a ${span} cm ${ws.desk.material} span.`,
      involves: [ws.id],
    }
  })
}
