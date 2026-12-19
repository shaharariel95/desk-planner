import { describe, expect, it } from 'vitest'
import type { CheckResult, CheckStatus } from '../domain/checks/types'
import { announceChanges } from './announceChanges'

function check(id: string, status: CheckStatus, title = id): CheckResult {
  return { id, status, title, value: null, unit: 'cm', message: '', threshold: '', involves: [] }
}

describe('announceChanges', () => {
  it('announces a check whose status changed', () => {
    expect(announceChanges([check('door', 'pass', 'Door')], [check('door', 'warn', 'Door')])).toBe('Warning: Door.')
  })

  it('announces a new check that is not passing', () => {
    const before = [check('collisions', 'pass', 'Overlaps')]
    const after = [check('collision:a:b', 'fail', 'Bed overlaps Desk')]
    expect(announceChanges(before, after)).toBe('Fail: Bed overlaps Desk.')
  })

  it('announces a failing check that went away as resolved', () => {
    const before = [check('collision:a:b', 'fail', 'Bed overlaps Desk')]
    const after = [check('collisions', 'pass', 'Overlaps')]
    expect(announceChanges(before, after)).toBe('Resolved: Bed overlaps Desk.')
  })

  it('stays quiet when nothing changed or a new check passes', () => {
    expect(announceChanges([check('door', 'pass')], [check('door', 'pass'), check('walkway', 'pass')])).toBe('')
  })
})
