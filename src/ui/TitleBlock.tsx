import type { CheckResult } from '../domain/checks/types'
import type { Layout } from '../domain/model'
import { formatLength, type Units } from '../domain/units'

interface TitleBlockProps {
  layout: Layout
  checks: CheckResult[]
  units: Units
  drawing: string
}

export function TitleBlock({ layout, checks, units, drawing }: TitleBlockProps) {
  const { room } = layout
  const area = (room.width * room.depth) / 10000
  const failing = checks.filter((c) => c.status === 'fail').length
  const warnings = checks.filter((c) => c.status === 'warn').length
  return (
    <dl className="title-block" aria-label="Drawing details">
      <div className="tb-name">
        <dt>Drawing</dt>
        <dd>
          {layout.name}, {drawing}
        </dd>
      </div>
      <div>
        <dt>Room</dt>
        <dd>
          {formatLength(room.width, units)} × {formatLength(room.depth, units)}
        </dd>
      </div>
      <div>
        <dt>Floor</dt>
        <dd>{area.toFixed(1)} m²</dd>
      </div>
      <div>
        <dt>Items</dt>
        <dd>{layout.items.length + layout.workstations.length}</dd>
      </div>
      <div>
        <dt>Redlines</dt>
        <dd>
          {failing} fail, {warnings} warn
        </dd>
      </div>
    </dl>
  )
}
