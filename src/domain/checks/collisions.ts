import { overlap2, type Box3 } from '../geometry/box'
import { quadOutsideRoom } from '../geometry/polygon'
import { quadBounds, quadOpeningOverlap, quadOverlapDepth, type Quad } from '../geometry/shape'
import type { FurnitureKind, Room, Vec2, Wall } from '../model'
import type { Scene } from '../scene/types'
import { wallFrame, wallRefOf } from '../walls'
import { leafEnd } from './doorSwing'
import { doorLabel, lowerFirst, openingLabel, patioLabel, round } from './labels'
import { CHAIR_TUCK, OVERLAP_SLACK, WALL_SLACK } from './thresholds'
import type { CheckResult } from './types'

interface Solid {
  id: string
  source: string
  label: string
  kind?: FurnitureKind | null
  box: Box3
  shape: Quad
}

interface OpeningSolid extends Solid {
  along: Vec2
}

function isSeatAtTable(seat: Solid, table: Solid): boolean {
  return seat.kind === 'dining-chair' && (table.kind === 'table' || table.kind === 'round-table')
}

function zOverlap(a: Box3, b: Box3): boolean {
  return Math.min(a.z + a.h, b.z + b.h) > Math.max(a.z, b.z)
}

function openingSolid(room: Room, wall: Wall, id: string, label: string, p: Vec2, q: Vec2, z: number, h: number): OpeningSolid {
  const { dir, inward } = wallFrame(room, wall)
  const shape: Quad = [p, q, { x: q.x + inward.x, y: q.y + inward.y }, { x: p.x + inward.x, y: p.y + inward.y }]
  return { id, source: id, label, box: { ...quadBounds(shape), z, h }, shape, along: dir }
}

function openingSolids(scene: Scene): OpeningSolid[] {
  const { room } = scene
  return [
    ...scene.doors.map((d) => openingSolid(room, d.wall, d.id, `Doorway (${lowerFirst(doorLabel(room, d.wall))})`, d.hinge, leafEnd(d, 0), 0, d.height)),
    ...scene.passages.map((p) => openingSolid(room, p.wall, p.id, openingLabel(room, p.wall), p.from, p.to, 0, p.height)),
    ...scene.patios.map((p) => openingSolid(room, p.wall, p.id, patioLabel(room, p.wall), p.from, p.to, 0, p.height)),
    ...scene.windows.map((w) => openingSolid(room, w.wall, w.id, `Window on ${wallRefOf(room, w.wall)}`, w.from, w.to, w.sill, w.height)),
  ]
}

function collisionResult(a: Solid, b: Solid, amount: number): CheckResult {
  return {
    id: `collision:${a.id}:${b.id}`,
    title: `${a.label} overlaps ${b.label}`,
    status: 'fail',
    value: round(amount, 1),
    unit: 'cm',
    threshold: 'no overlap',
    message: `${a.label} and ${b.label} overlap by ${round(amount)} cm.`,
    involves: [a.source, b.source],
  }
}

export function collisionChecks(scene: Scene): CheckResult[] {
  const results: CheckResult[] = []
  const solids: Solid[] = scene.boxes
    .filter((b) => b.role !== 'rug')
    .map((b) => ({ id: b.id, source: b.sourceId, label: b.label, kind: b.kind, box: b.box, shape: b.shape }))

  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i]
      const b = solids[j]
      if (!a || !b || a.source === b.source || !zOverlap(a.box, b.box)) {
        continue
      }
      const depth = overlap2(a.box, b.box) ? quadOverlapDepth(a.shape, b.shape) : null
      const allowed = isSeatAtTable(a, b) || isSeatAtTable(b, a) ? CHAIR_TUCK : OVERLAP_SLACK
      if (depth !== null && depth > allowed) {
        results.push(collisionResult(a, b, depth))
      }
    }
  }

  for (const s of solids) {
    for (const o of openingSolids(scene)) {
      const amount = zOverlap(s.box, o.box) && overlap2(s.box, o.box) ? quadOpeningOverlap(s.shape, o.shape, o.along, OVERLAP_SLACK) : null
      if (amount !== null) {
        results.push(collisionResult(s, o, amount))
      }
    }
  }

  const worstOutside = new Map<string, { label: string; out: number }>()
  for (const b of scene.boxes) {
    const out = quadOutsideRoom(b.shape, scene.room)
    const prev = worstOutside.get(b.sourceId)
    if (out > WALL_SLACK && (!prev || out > prev.out)) {
      const ws = scene.workstations.find((w) => w.id === b.workstationId)
      worstOutside.set(b.sourceId, { label: ws ? ws.label : b.label, out })
    }
  }
  for (const [source, { label, out }] of worstOutside) {
    results.push({
      id: `outside:${source}`,
      title: `${label} is outside the room`,
      status: 'fail',
      value: round(out, 1),
      unit: 'cm',
      threshold: 'inside the room',
      message: `${label} sticks ${round(out)} cm past the wall.`,
      involves: [source],
    })
  }

  if (results.length === 0) {
    results.push({
      id: 'collisions',
      title: 'Overlaps',
      status: 'pass',
      value: null,
      unit: 'cm',
      threshold: 'no overlap',
      message: 'Nothing overlaps, and everything is inside the room.',
      involves: [],
    })
  }
  return results
}
