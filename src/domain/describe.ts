import type { CheckResult, CheckStatus } from './checks/types'
import type { Wall } from './model'
import type { Scene, SceneBox } from './scene/types'
import { formatLength, localizeLengths, type Units } from './units'

const STATUS_WORD: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Warning', fail: 'Fail' }

function mountedWall(scene: Scene, b: SceneBox): Wall {
  const { x, y, w, d } = b.box
  if (y <= 0) {
    return 'back'
  }
  if (x + w >= scene.room.width) {
    return 'right'
  }
  if (y + d >= scene.room.depth) {
    return 'front'
  }
  return 'left'
}

function sizePair(a: number, b: number, units: Units): string {
  const first = units === 'cm' ? `${Math.round(a)}` : formatLength(a, units)
  return `${first} by ${formatLength(b, units)}`
}

function describeBox(scene: Scene, b: SceneBox, units: Units): string {
  const len = (cm: number): string => formatLength(cm, units)
  const { x, y, w, d, z } = b.box
  if (b.role === 'wall-item' || b.role === 'wall-feature') {
    const wall = mountedWall(scene, b)
    const along = wall === 'back' || wall === 'front' ? w : d
    return `${b.label} on the ${wall} wall, ${len(along)} wide, bottom edge at ${len(z)}.`
  }
  const left = x
  const right = scene.room.width - x - w
  const back = y
  const front = scene.room.depth - y - d
  const place = (gap: number, wall: string): string => (gap <= 0 ? `against the ${wall} wall` : `${len(gap)} from the ${wall} wall`)
  const depthPart = back <= front ? place(back, 'back') : place(front, 'front')
  const widthPart = left <= right ? place(left, 'left') : place(right, 'right')
  return `${b.label}, ${sizePair(w, d, units)}, ${depthPart}, ${widthPart}.`
}

export function describeLayout(scene: Scene, checks: CheckResult[], units: Units): string[] {
  const len = (cm: number): string => formatLength(cm, units)
  const { room } = scene
  const lines = [`Room: ${sizePair(room.width, room.depth, units)}, ceiling ${len(room.height)}.`]
  for (const door of scene.doors) {
    const way = door.swing === 'in' ? 'opening into the room' : 'opening outward'
    lines.push(`Door on the ${door.wall} wall, ${len(door.width)} wide, ${way}.`)
  }
  for (const w of scene.windows) {
    lines.push(`Window on the ${w.wall} wall, ${len(Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y))} wide, sill at ${len(w.sill)}.`)
  }
  for (const p of scene.passages) {
    lines.push(`Open doorway on the ${p.wall} wall, ${len(Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y))} wide.`)
  }
  for (const b of scene.boxes) {
    lines.push(describeBox(scene, b, units))
  }
  for (const c of checks) {
    lines.push(`${STATUS_WORD[c.status]}: ${c.title}. ${localizeLengths(c.message, units)}`)
  }
  return lines
}
