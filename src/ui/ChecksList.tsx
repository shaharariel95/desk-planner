import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CheckResult, CheckStatus } from '../domain/checks/types'
import { localizeLengths, type Units } from '../domain/units'
import { STATUS_WORD, announceChanges } from './announceChanges'
import { checkSummary, formatCheckValue } from './formatCheck'

const STATUS_ICON: Record<CheckStatus, string> = { pass: '✓', warn: '!', fail: '✕' }
const ORDER: Record<CheckStatus, number> = { fail: 0, warn: 1, pass: 2 }

export function ChecksList({ checks, units }: { checks: CheckResult[]; units: Units }) {
  const previous = useRef<CheckResult[] | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [showPassing, setShowPassing] = useState(false)
  const passingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const foldFocused = useRef(false)

  useEffect(() => {
    const text = previous.current === null ? '' : announceChanges(previous.current, checks)
    previous.current = checks
    if (text !== '') {
      setAnnouncement(text)
    }
  }, [checks])

  const sorted = [...checks].sort((a, b) => ORDER[a.status] - ORDER[b.status])
  const open = sorted.filter((c) => c.status !== 'pass')
  const passing = sorted.filter((c) => c.status === 'pass')
  if (passing.length === 0 && showPassing) {
    setShowPassing(false)
  }

  useLayoutEffect(() => {
    if (passing.length === 0 && foldFocused.current) {
      foldFocused.current = false
      heading.current?.focus()
    }
  }, [passing.length])

  const item = (c: CheckResult) => {
    const value = formatCheckValue(c, units)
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
  }

  return (
    <section className="panel-section" aria-labelledby="checks-heading">
      <h2 id="checks-heading" ref={heading} tabIndex={-1}>
        Fit checks
      </h2>
      <p className="check-summary">{checkSummary(checks)}</p>
      {open.length > 0 && <ul className="checks">{open.map(item)}</ul>}
      {passing.length > 0 && (
        <>
          <button
            type="button"
            className="quiet check-fold"
            aria-expanded={showPassing}
            aria-controls={passingId}
            onClick={() => setShowPassing(!showPassing)}
            onFocus={() => {
              foldFocused.current = true
            }}
            onBlur={() => {
              foldFocused.current = false
            }}
          >
            <span className="check-fold-icon" aria-hidden="true">
              {STATUS_ICON.pass}
            </span>
            {showPassing ? 'Hide passing checks' : `Show ${passing.length} passing ${passing.length === 1 ? 'check' : 'checks'}`}
          </button>
          {showPassing && (
            <ul id={passingId} className="checks">
              {passing.map(item)}
            </ul>
          )}
        </>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}
