import type { CheckResult, CheckStatus } from '../domain/checks/types'

export function worstStatusById(checks: CheckResult[]): Map<string, CheckStatus> {
  const map = new Map<string, CheckStatus>()
  for (const c of checks) {
    if (c.status === 'pass') {
      continue
    }
    for (const id of c.involves) {
      if (map.get(id) !== 'fail') {
        map.set(id, c.status)
      }
    }
  }
  return map
}
