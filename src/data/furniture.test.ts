import { describe, expect, it } from 'vitest'
import { createItem, FURNITURE_LIBRARY } from './furniture'

describe('furniture library', () => {
  it('has positive sizes, unique kinds and labels', () => {
    const kinds = new Set<string>()
    for (const t of FURNITURE_LIBRARY) {
      expect(t.w).toBeGreaterThan(0)
      expect(t.d).toBeGreaterThan(0)
      expect(t.h).toBeGreaterThan(0)
      expect(t.label.length).toBeGreaterThan(0)
      expect(kinds.has(t.kind)).toBe(false)
      kinds.add(t.kind)
    }
  })

  it('creates an item from a template at a position', () => {
    const item = createItem('bed-double', { x: 10, y: 20 }, 'a')
    expect(item).toMatchObject({ id: 'a', kind: 'bed-double', x: 10, y: 20, rotation: 0, layer: 'floor', w: 140, d: 200, h: 50 })
  })

  it('gives wall-layer items a wall position', () => {
    const pic = createItem('picture', { x: 0, y: 0 }, 'p')
    expect(pic.layer).toBe('wall')
    expect(pic.wall).toEqual({ wall: 'back', offset: 0, z: 150 })
  })
})
