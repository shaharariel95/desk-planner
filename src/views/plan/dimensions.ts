import type { Vec2 } from '../../domain/model'
import { legroomSpan } from '../../domain/checks/workstation'
import { workstationToRoom } from '../../domain/scene/frame'
import type { Scene } from '../../domain/scene/types'

/** A dimension from `from` to `to`, drawn `offset` cm to the left of that direction. */
export interface DimLine {
  from: Vec2
  to: Vec2
  offset: number
  label: number
}

const ROOM_OFFSET = 22
const ITEM_OFFSET = 9
const LEGROOM_LINE_INSET = 8

function line(from: Vec2, to: Vec2, offset: number): DimLine {
  const label = Math.round(Math.hypot(to.x - from.x, to.y - from.y) * 10) / 10
  return { from, to, offset, label }
}

export function dimensionLines(scene: Scene, selectedId: string | null): DimLine[] {
  const { width, depth } = scene.room
  const lines: DimLine[] = [
    line({ x: 0, y: 0 }, { x: width, y: 0 }, ROOM_OFFSET),
    line({ x: 0, y: depth }, { x: 0, y: 0 }, ROOM_OFFSET),
  ]
  const ws = scene.workstations.find((s) => s.id === selectedId)
  const selected = ws ? ws.footprint : scene.boxes.find((b) => b.sourceId === selectedId)?.box
  if (!selected) {
    return lines
  }
  const { x, y, w, d } = selected
  const cx = x + w / 2
  const cy = y + d / 2
  lines.push(line({ x, y }, { x: x + w, y }, ITEM_OFFSET), line({ x, y: y + d }, { x, y }, ITEM_OFFSET))
  const gaps: [Vec2, Vec2][] = [
    [{ x: 0, y: cy }, { x, y: cy }],
    [{ x: x + w, y: cy }, { x: width, y: cy }],
    [{ x: cx, y: 0 }, { x: cx, y }],
    [{ x: cx, y: y + d }, { x: cx, y: depth }],
  ]
  for (const [from, to] of gaps) {
    const gap = line(from, to, 0)
    if (gap.label > 0) {
      lines.push(gap)
    }
  }
  if (ws) {
    const span = legroomSpan(ws)
    if (span.to > span.from) {
      const y = ws.desk.depth - LEGROOM_LINE_INSET
      const a = workstationToRoom(ws, { x: span.from, y, z: 0, w: 0, d: 0, h: 0 })
      const b = workstationToRoom(ws, { x: span.to, y, z: 0, w: 0, d: 0, h: 0 })
      lines.push(line({ x: a.x, y: a.y }, { x: b.x, y: b.y }, 0))
    }
  }
  return lines
}
