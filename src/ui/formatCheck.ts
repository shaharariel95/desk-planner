import type { CheckResult } from '../domain/checks/types'
import { formatLength, type Units } from '../domain/units'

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
