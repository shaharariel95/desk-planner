import { WALL_FEATURE_LABEL, type Layout } from './model'

/** What to call each thing: its label, numbered in the order listed when several share it. */
export function distinctLabels(layout: Layout): Map<string, string> {
  const things = [
    ...layout.items.map(({ id, label }) => ({ id, label })),
    ...layout.wallFeatures.map((f) => ({ id: f.id, label: f.label ?? WALL_FEATURE_LABEL[f.kind] })),
    ...layout.workstations.map(({ id, label }) => ({ id, label })),
  ]
  const count = new Map<string, number>()
  for (const { label } of things) {
    count.set(label, (count.get(label) ?? 0) + 1)
  }
  const last = new Map<string, number>()
  const names = new Map<string, string>()
  for (const { id, label } of things) {
    if (count.get(label) === 1) {
      names.set(id, label)
      continue
    }
    let n = (last.get(label) ?? 0) + 1
    while (count.has(`${label} ${n}`)) {
      n++
    }
    last.set(label, n)
    names.set(id, `${label} ${n}`)
  }
  return names
}
