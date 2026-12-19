import { overlap2, type Box2, type Box3 } from '../geometry/box'
import type { Room, Vec2, Wall } from '../model'
import type { Scene, SceneBox } from '../scene/types'
import { wallFrame } from '../walls'
import { leafEnd } from './doorSwing'
import { doorLabel, round } from './labels'
import type { CheckResult } from './types'

interface Solid {
  id: string
  source: string
  label: string
  box: Box3
}

function zOverlap(a: Box3, b: Box3): boolean {
  return Math.min(a.z + a.h, b.z + b.h) > Math.max(a.z, b.z)
}

function spanFootprint(room: Room, wall: Wall, p: Vec2, q: Vec2): Box2 {
  const { inward } = wallFrame(room, wall)
  const xs = [p.x, q.x, p.x + inward.x, q.x + inward.x]
  const ys = [p.y, q.y, p.y + inward.y, q.y + inward.y]
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, d: Math.max(...ys) - y }
}

function openingSolids(scene: Scene): Solid[] {
  const { room } = scene
  return [
    ...scene.doors.map((d) => ({
      id: d.id,
      source: d.id,
      label: `Doorway (${doorLabel(d.wall).toLowerCase()})`,
      box: { ...spanFootprint(room, d.wall, d.hinge, leafEnd(d, 0)), z: 0, h: d.height },
    })),
    ...scene.passages.map((p) => ({
      id: p.id,
      source: p.id,
      label: `Opening on the ${p.wall} wall`,
      box: { ...spanFootprint(room, p.wall, p.from, p.to), z: 0, h: p.height },
    })),
    ...scene.windows.map((w) => ({
      id: w.id,
      source: w.id,
      label: `Window on the ${w.wall} wall`,
      box: { ...spanFootprint(room, w.wall, w.from, w.to), z: w.sill, h: w.height },
    })),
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

function outsideAmount(scene: Scene, b: SceneBox): number {
  const { width, depth } = scene.room
  return Math.max(-b.box.x, -b.box.y, b.box.x + b.box.w - width, b.box.y + b.box.d - depth, 0)
}

export function collisionChecks(scene: Scene): CheckResult[] {
  const results: CheckResult[] = []
  const solids: Solid[] = scene.boxes
    .filter((b) => b.role !== 'rug')
    .map((b) => ({ id: b.id, source: b.sourceId, label: b.label, box: b.box }))

  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i]
      const b = solids[j]
      if (!a || !b || a.source === b.source || !zOverlap(a.box, b.box)) {
        continue
      }
      const o = overlap2(a.box, b.box)
      if (o) {
        results.push(collisionResult(a, b, Math.min(o.w, o.d)))
      }
    }
  }

  for (const s of solids) {
    for (const o of openingSolids(scene)) {
      const amount = zOverlap(s.box, o.box) ? overlap2(s.box, o.box) : null
      if (amount) {
        results.push(collisionResult(s, o, Math.max(amount.w, amount.d)))
      }
    }
  }

  const worstOutside = new Map<string, { label: string; out: number }>()
  for (const b of scene.boxes) {
    const out = outsideAmount(scene, b)
    const prev = worstOutside.get(b.sourceId)
    if (out > 0 && (!prev || out > prev.out)) {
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
