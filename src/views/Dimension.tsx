import type { Vec2 } from '../domain/model'
import { formatLength, type Units } from '../domain/units'
import type { DimLine } from './plan/dimensions'
import './drawing.css'

export function Dimension({ line, units }: { line: DimLine; units: Units }) {
  const dx = line.to.x - line.from.x
  const dy = line.to.y - line.from.y
  const len = Math.hypot(dx, dy)
  const nx = dy / len
  const ny = -dx / len
  const a = { x: line.from.x + nx * line.offset, y: line.from.y + ny * line.offset }
  const b = { x: line.to.x + nx * line.offset, y: line.to.y + ny * line.offset }
  const mid = { x: (a.x + b.x) / 2 + nx * 4, y: (a.y + b.y) / 2 + ny * 4 }
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  const upright = angle > 90 || angle < -90 ? angle + 180 : angle
  const tick = (p: Vec2) => `M ${p.x - 2.5} ${p.y + 2.5} L ${p.x + 2.5} ${p.y - 2.5}`
  return (
    <g className="dim">
      {line.offset > 0 && (
        <>
          <line x1={line.from.x} y1={line.from.y} x2={a.x + nx * 3} y2={a.y + ny * 3} className="dim-ext" />
          <line x1={line.to.x} y1={line.to.y} x2={b.x + nx * 3} y2={b.y + ny * 3} className="dim-ext" />
        </>
      )}
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <path d={`${tick(a)} ${tick(b)}`} className="dim-tick" />
      <text x={mid.x} y={mid.y} transform={`rotate(${upright} ${mid.x} ${mid.y})`} className="dim-label">
        {formatLength(line.label, units, units === 'in' ? 1 : 0)}
      </text>
    </g>
  )
}
