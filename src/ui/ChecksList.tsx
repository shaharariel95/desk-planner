import { useEffect, useRef, useState } from 'react'
import type { CheckResult, CheckStatus } from '../domain/checks/types'
import { formatLength, localizeLengths, type Units } from '../domain/units'
import { STATUS_WORD, announceChanges } from './announceChanges'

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
  const previous = useRef<CheckResult[] | null>(null)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    const text = previous.current === null ? '' : announceChanges(previous.current, checks)
    previous.current = checks
    if (text !== '') {
      setAnnouncement(text)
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
