import type { Vec2 } from '../domain/model'

function num(el: Element, name: string): number {
  return Number(el.getAttribute(name) ?? 0)
}

export function pathPoints(el: Element): Vec2[] {
  const d = el.getAttribute('d') ?? ''
  if (!/^[MLQCZ\d\s.,-]*$/.test(d)) {
    throw new Error(`path uses commands other than absolute M L Q C Z: ${d}`)
  }
  const ns = (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number)
  const points: Vec2[] = []
  for (let i = 0; i + 1 < ns.length; i += 2) {
    points.push({ x: ns[i]!, y: ns[i + 1]! })
  }
  return points
}

/** Test helper: the extreme points of every shape a symbol draws, for bounds checks. */
export function drawnPoints(svg: Element): Vec2[] {
  const points: Vec2[] = []
  for (const el of svg.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase()
    if (tag === 'rect') {
      points.push({ x: num(el, 'x'), y: num(el, 'y') }, { x: num(el, 'x') + num(el, 'width'), y: num(el, 'y') + num(el, 'height') })
    } else if (tag === 'line') {
      points.push({ x: num(el, 'x1'), y: num(el, 'y1') }, { x: num(el, 'x2'), y: num(el, 'y2') })
    } else if (tag === 'circle') {
      const r = num(el, 'r')
      points.push({ x: num(el, 'cx') - r, y: num(el, 'cy') - r }, { x: num(el, 'cx') + r, y: num(el, 'cy') + r })
    } else if (tag === 'path') {
      points.push(...pathPoints(el))
    } else if (tag !== 'g') {
      throw new Error(`unexpected element ${tag}`)
    }
  }
  return points
}
