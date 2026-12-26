import type { CheckResult } from '../domain/checks/types'
import { formatLength, type Units } from '../domain/units'

export function checkSummary(checks: CheckResult[]): string {
  const counts = { fail: 0, warn: 0, pass: 0 }
  for (const c of checks) {
    counts[c.status]++
  }
  return `${counts.fail} failing, ${counts.warn} ${counts.warn === 1 ? 'warning' : 'warnings'}, ${counts.pass} passing`
}

const STATUS = { fail: 'Fail', warn: 'Warning', pass: 'Pass' } as const

/** A check as one line for an AI, in centimetres. */
export function openCheckLine(c: CheckResult): string {
  const value = formatCheckValue(c, 'cm')
  return `- ${STATUS[c.status]}: ${c.title}${value === null ? '' : ` (${value})`}. ${c.message} Limit: ${c.threshold}`
}

export function formatCheckValue(c: CheckResult, units: Units): string | null {
  if (c.value === null) {
    return null
  }
  if (c.unit === 'cm') {
    return formatLength(c.value, units, units === 'in' ? 1 : 0)
  }
  if (c.unit === 'deg') {
    return `${c.value}°`
  }
  return `${c.value} ${c.unit}`
}
