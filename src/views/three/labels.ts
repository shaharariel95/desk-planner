import { workstationToRoom } from '../../domain/scene/frame'
import type { Scene } from '../../domain/scene/types'
import { roomBounds } from '../../domain/walls'
import { formatLength, type Units } from '../../domain/units'
import { toThree, type Triple } from './space'

export interface DimensionLabel {
  id: string
  text: string
  position: Triple
}

export function dimensionLabels(scene: Scene, units: Units): DimensionLabel[] {
  const { w: width, d: depth } = roomBounds(scene.room)
  const { height } = scene.room
  const len = (cm: number): string => formatLength(cm, units)
  const labels: DimensionLabel[] = [
    { id: 'room-width', text: len(width), position: toThree({ x: width / 2, y: 0, z: height }) },
    { id: 'room-depth', text: len(depth), position: toThree({ x: 0, y: depth / 2, z: height }) },
    { id: 'room-height', text: len(height), position: toThree({ x: 0, y: 0, z: height / 2 }) },
  ]
  for (const ws of scene.workstations) {
    const edge = workstationToRoom(ws, { x: ws.desk.width / 2, y: ws.desk.depth, z: 0, w: 0, d: 0, h: 0 })
    labels.push({ id: `desk-${ws.id}`, text: len(ws.desk.width), position: toThree({ x: edge.x, y: edge.y, z: ws.desk.topZ }) })
  }
  return labels
}
