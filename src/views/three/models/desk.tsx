import { useEffect, useMemo } from 'react'
import { DoubleSide, ExtrudeGeometry, Path, Shape } from 'three'
import { panelHoles } from './geometry'
import { COLOURS } from './colours'
import { Box, Rounded, type PaintedSize, type SizeCm } from './parts'

const { oak: OAK, steel: STEEL, white: PANEL, black: BLACK, graphite: GRAPHITE } = COLOURS
const RAIL = 3

export function DeskTop({ w, d, h, color = OAK }: PaintedSize) {
  return <Rounded size={[w, h, d]} at={[0, h / 2, 0]} color={color} r={0.6} />
}

/** A front and a back post, joined at the floor and under the top. */
export function FrameLeg({ w, d, h }: SizeCm) {
  const post = Math.min(5, d / 4)
  const rail = Math.min(RAIL, h / 4)
  const span = Math.max(0, d - 2 * post)
  return (
    <group>
      {[-1, 1].map((side) => (
        <Box key={side} size={[w, h, post]} at={[0, h / 2, side * (d / 2 - post / 2)]} color={STEEL} />
      ))}
      <Box size={[w, rail, span]} at={[0, rail / 2, 0]} color={STEEL} />
      <Box size={[w, rail, span]} at={[0, h - rail / 2, 0]} color={STEEL} />
    </group>
  )
}

function panelGeometry(d: number, h: number, thick: number, holes: boolean): ExtrudeGeometry {
  const bevel = Math.min(0.3, thick / 4, d / 4, h / 4)
  const shape = new Shape()
  shape.moveTo(-d / 2 + bevel, bevel)
  shape.lineTo(d / 2 - bevel, bevel)
  shape.lineTo(d / 2 - bevel, h - bevel)
  shape.lineTo(-d / 2 + bevel, h - bevel)
  shape.closePath()
  if (holes) {
    for (const hole of panelHoles(d, h)) {
      const path = new Path()
      path.absarc(hole.x, hole.y, hole.r, 0, Math.PI * 2, true)
      shape.holes.push(path)
    }
  }
  return new ExtrudeGeometry(shape, { depth: Math.max(0.05, thick - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 20 })
}

/** A slab running front to back, optionally with a pattern of round holes through it. */
export function PanelLeg({ w, d, h, holes }: SizeCm & { holes: boolean }) {
  const geometry = useMemo(() => panelGeometry(d, h, w, holes), [d, h, w, holes])
  useEffect(() => () => geometry.dispose(), [geometry])
  const bevel = Math.min(0.3, w / 4, d / 4, h / 4)
  return (
    <mesh geometry={geometry} position={[-w / 2 + bevel, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <meshStandardMaterial color={PANEL} side={DoubleSide} />
    </mesh>
  )
}

/** A drawer cabinet with three evenly spaced fronts and bar handles. */
export function PedestalLeg({ w, d, h }: SizeCm) {
  const front = Math.min(1.5, d / 4)
  const gap = Math.min(0.6, h / 30)
  const drawerH = (h - 4 * gap) / 3
  return (
    <group>
      <Box size={[w, h, d - front]} at={[0, h / 2, -front / 2]} color={PANEL} />
      {[0, 1, 2].map((i) => {
        const y = gap + drawerH / 2 + i * (drawerH + gap)
        return (
          <group key={i}>
            <Box size={[w - 2 * gap, drawerH, front * 0.6]} at={[0, y, d / 2 - front * 0.7]} color={PANEL} />
            <Box size={[Math.min(12, w * 0.4), 1, front * 0.4]} at={[0, y + drawerH * 0.3, d / 2 - front * 0.2]} color={STEEL} />
          </group>
        )
      })}
    </group>
  )
}

/** A two-stage lifting column on a foot that runs the leg's depth. */
export function SitStandLeg({ w, d, h }: SizeCm) {
  const foot = Math.min(3, h / 6)
  const bracket = Math.min(2, h / 10)
  const column = h - foot - bracket
  const colD = Math.min(w * 0.8, d)
  return (
    <group>
      <Rounded size={[w, foot, d]} at={[0, foot / 2, 0]} color={BLACK} r={1.2} />
      <Box size={[w, column * 0.55, colD]} at={[0, foot + column * 0.275, 0]} color={BLACK} />
      <Box size={[w * 0.83, column * 0.45, colD * 0.83]} at={[0, foot + column * 0.775, 0]} color={GRAPHITE} />
      <Box size={[w, bracket, Math.max(colD, d - 14)]} at={[0, h - bracket / 2, 0]} color={BLACK} />
    </group>
  )
}
