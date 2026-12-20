import type { CheckResult, CheckStatus } from '../domain/checks/types'
import type { SceneRole } from '../domain/scene/types'

/** A check naming a whole workstation highlights only its desk top. */
export function partStatus(
  status: Map<string, CheckStatus>,
  workstationIds: Set<string>,
  part: { id: string; sourceId: string; role: SceneRole },
): CheckStatus | null {
  const own = status.get(part.id)
  if (own) {
    return own
  }
  if (workstationIds.has(part.sourceId) && part.role !== 'desk-top') {
    return null
  }
  return status.get(part.sourceId) ?? null
}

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
