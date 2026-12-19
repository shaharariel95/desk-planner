import { useEffect, useRef, useState } from 'react'
import type { CheckResult, CheckStatus } from '../domain/checks/types'
import { formatLength, localizeLengths, type Units } from '../domain/units'

const STATUS_WORD: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Warning', fail: 'Fail' }
const STATUS_ICON: Record<CheckStatus, string> = { pass: '✓', warn: '!', fail: '✕' }
const ORDER: Record<CheckStatus, number> = { fail: 0, warn: 1, pass: 2 }

function formatValue(c: CheckResult, units: Units): string | null {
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

export function ChecksList({ checks, units }: { checks: CheckResult[]; units: Units }) {
  const previous = useRef<Map<string, CheckStatus>>(new Map())
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    const changed = checks.filter((c) => {
      const before = previous.current.get(c.id)
      return before !== undefined && before !== c.status
    })
    previous.current = new Map(checks.map((c) => [c.id, c.status]))
    if (changed.length > 0) {
      setAnnouncement(changed.map((c) => `${STATUS_WORD[c.status]}: ${c.title}.`).join(' '))
    }
  }, [checks])

  const sorted = [...checks].sort((a, b) => ORDER[a.status] - ORDER[b.status])
  const counts = { fail: 0, warn: 0, pass: 0 }
  for (const c of checks) {
    counts[c.status]++
  }

  return (
    <section className="panel-section" aria-labelledby="checks-heading">
      <h2 id="checks-heading">Fit checks</h2>
      <p className="check-summary">
        {counts.fail} failing, {counts.warn} {counts.warn === 1 ? 'warning' : 'warnings'}, {counts.pass} passing
      </p>
      <ul className="checks">
        {sorted.map((c) => {
          const value = formatValue(c, units)
          return (
            <li key={c.id} className={`check-item check-${c.status}`}>
              <span className="check-icon" aria-hidden="true">
                {STATUS_ICON[c.status]}
              </span>
              <div>
                <p className="check-title">
                  <span className="check-status">{STATUS_WORD[c.status]}:</span> {c.title}
                  {value && <span className="check-value"> {value}</span>}
                </p>
                <p className="check-message">{localizeLengths(c.message, units)}</p>
                <p className="check-threshold">Limit: {localizeLengths(c.threshold, units)}</p>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}
