import type { CheckResult, CheckStatus } from '../domain/checks/types'

export const STATUS_WORD: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Warning', fail: 'Fail' }

/** What changed between two check runs, as one sentence per change for the live region. */
export function announceChanges(before: CheckResult[], after: CheckResult[]): string {
  const old = new Map(before.map((c) => [c.id, c.status]))
  const now = new Set(after.map((c) => c.id))
  const lines: string[] = []
  for (const c of after) {
    const was = old.get(c.id)
    if (was === undefined ? c.status !== 'pass' : was !== c.status) {
      lines.push(`${STATUS_WORD[c.status]}: ${c.title}.`)
    }
  }
  for (const c of before) {
    if (!now.has(c.id) && c.status !== 'pass') {
      lines.push(`Resolved: ${c.title}.`)
    }
  }
  return lines.join(' ')
}
