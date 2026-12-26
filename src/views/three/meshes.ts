import type { CheckResult, CheckStatus } from '../../domain/checks/types'
import { elevationOf, wallPanels } from '../../domain/elevation'
import { cosDeg, sinDeg } from '../../domain/geometry/angle'
import type { Box3 } from '../../domain/geometry/box'
import { quadSize, turnPoint } from '../../domain/geometry/shape'
import { roomPolygon } from '../../domain/geometry/polygon'
import type { Room, Vec2, Wall } from '../../domain/model'
import type { Scene, SceneBox, SceneRole } from '../../domain/scene/types'
import { roomWalls, wallBearing } from '../../domain/walls'
import { partStatus, worstStatusById } from '../status'
import { modelFor, monitorOf, type ModelKind } from './models/modelFor'
import { metres, toThree, type Triple } from './space'

export type Tone = 'furniture' | 'rug' | 'wall-item' | 'feature' | 'desk' | 'leg' | 'computer' | 'screen' | 'stand' | 'chair'

export interface MeshSpec {
  id: string
  sourceId: string
  tone: Tone
  /** Centre of the box. */
  position: Triple
  /** True size, before the turn. */
  size: Triple
  rotationY: number
  status: CheckStatus | null
  model: ModelKind | null
  color: string | undefined
  /** True size in cm, for the model. */
  sizeCm: { w: number; d: number; h: number }
  modelRotationY: number
  /** A monitor on an arm: cm from the panel's back to the desk's back edge, and from its bottom down to the desk top. */
  arm: { reach: number; drop: number } | null
}

export interface PlaneSpec {
  id: string
  position: Triple
  size: [number, number]
  rotationY: number
}

const TONES: Record<SceneRole, Tone> = {
  furniture: 'furniture',
  rug: 'rug',
  'wall-item': 'wall-item',
  'wall-feature': 'feature',
  'desk-top': 'desk',
  leg: 'leg',
  tower: 'computer',
  mini: 'computer',
  laptop: 'computer',
  'under-desk': 'furniture',
  'monitor-panel': 'screen',
  'monitor-stand': 'stand',
  chair: 'chair',
  keyboard: 'computer',
  mouse: 'computer',
}

/** Rotation about Y that turns a plane's +Z normal to face into the room from this wall, in (−π, π]. */
function facing(room: Room, wall: Wall): number {
  const turn = -wallBearing(room, wall)
  return ((turn <= -180 ? turn + 360 : turn) * Math.PI) / 180 + 0
}

export function sceneMeshes(scene: Scene, checks: CheckResult[]): MeshSpec[] {
  const status = worstStatusById(checks)
  const workstationIds = new Set(scene.workstations.map((ws) => ws.id))
  return scene.boxes.map((b) => {
    const { x, y, z, w, d, h } = b.box
    const size = quadSize(b.shape)
    const rotationY = b.angle === 0 ? 0 : (-b.angle * Math.PI) / 180
    const model = modelFor(scene, b)
    return {
      id: b.id,
      sourceId: b.sourceId,
      tone: TONES[b.role],
      position: toThree({ x: x + w / 2, y: y + d / 2, z: z + h / 2 }),
      size: [metres(size.w), metres(h), metres(size.d)],
      rotationY,
      status: partStatus(status, workstationIds, b),
      model,
      color: b.color,
      sizeCm: { w: size.w, d: size.d, h },
      modelRotationY: b.role === 'chair' ? rotationY + Math.PI : rotationY,
      arm: model === 'monitor-arm' ? armOf(scene, b) : null,
    }
  })
}

function armOf(scene: Scene, b: SceneBox): MeshSpec['arm'] {
  const monitor = monitorOf(scene, b)
  const desk = scene.workstations.find((ws) => ws.id === b.workstationId)?.desk
  if (!monitor || !desk) {
    return null
  }
  const { panel, turn } = monitor
  return { reach: turn === 0 ? panel.y : reachToEdge(panel, turn, desk.width), drop: panel.z - desk.topZ }
}

/** From the back of a turned panel, straight back to the first desk edge it meets. */
function reachToEdge(panel: Box3, turn: number, deskWidth: number): number {
  const back = turnPoint({ x: 0, y: -panel.d / 2 }, turn)
  const x = panel.x + panel.w / 2 + back.x
  const y = panel.y + panel.d / 2 + back.y
  const toSide = turn > 0 ? deskWidth - x : x
  return Math.max(0, Math.min(y / cosDeg(turn), toSide / Math.abs(sinDeg(turn))))
}

export function wallPlanes(scene: Scene): PlaneSpec[] {
  return roomWalls(scene.room).flatMap(({ id: wall, start, dir }) => {
    return wallPanels(elevationOf(scene, wall)).map((p, i) => {
      const along = p.u + p.w / 2
      return {
        id: `${wall}-${i}`,
        position: toThree({ x: start.x + dir.x * along, y: start.y + dir.y * along, z: p.z + p.h / 2 }),
        size: [metres(p.w), metres(p.h)],
        rotationY: facing(scene.room, wall),
      }
    })
  })
}

export interface FrameSpec {
  id: string
  kind: 'window' | 'patio'
  /** Centre of the hole. */
  position: Triple
  rotationY: number
  sizeCm: { w: number; h: number }
}

export function openingFrames(scene: Scene): FrameSpec[] {
  const frame = (id: string, kind: FrameSpec['kind'], wall: Wall, from: Vec2, to: Vec2, bottom: number, h: number): FrameSpec => ({
    id,
    kind,
    position: toThree({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: bottom + h / 2 }),
    rotationY: facing(scene.room, wall),
    sizeCm: { w: Math.hypot(to.x - from.x, to.y - from.y), h },
  })
  return [
    ...scene.windows.map((w) => frame(w.id, 'window', w.wall, w.from, w.to, w.sill, w.height)),
    ...scene.patios.map((p) => frame(p.id, 'patio', p.wall, p.from, p.to, 0, p.height)),
  ]
}

/** The floor outline in metres, as a shape that lies flat once turned −90° about X. */
export function floorShape(scene: Scene): Vec2[] {
  return roomPolygon(scene.room).map((p) => ({ x: metres(p.x), y: -metres(p.y) }))
}
