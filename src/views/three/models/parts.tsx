import { RoundedBox } from '@react-three/drei'

/** Models are drawn in cm, standing on y = 0, centred on x and z, front facing +z. */
export interface SizeCm {
  w: number
  d: number
  h: number
}

export type Vec = [number, number, number]

/** The smallest size any piece is drawn at, so a 1 cm box never builds empty or inverted geometry. */
const MIN_PIECE = 0.05

function clamp(size: Vec): Vec {
  return [Math.max(MIN_PIECE, size[0]), Math.max(MIN_PIECE, size[1]), Math.max(MIN_PIECE, size[2])]
}

export function Box({ size, at, color, rot = [0, 0, 0] }: { size: Vec; at: Vec; color: string; rot?: Vec }) {
  return (
    <mesh position={at} rotation={rot}>
      <boxGeometry args={clamp(size)} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

export function Rounded({ size, at, color, r = 1, rot = [0, 0, 0] }: { size: Vec; at: Vec; color: string; r?: number; rot?: Vec }) {
  const s = clamp(size)
  const radius = Math.max(0, Math.min(r, ...s.map((v) => v / 2 - 0.01)))
  return (
    <RoundedBox args={s} radius={radius} smoothness={3} position={at} rotation={rot}>
      <meshStandardMaterial color={color} />
    </RoundedBox>
  )
}

export function Cyl({ r, h, at, color, rot = [0, 0, 0], seg = 24 }: { r: number; h: number; at: Vec; color: string; rot?: Vec; seg?: number }) {
  return (
    <mesh position={at} rotation={rot}>
      <cylinderGeometry args={[Math.max(MIN_PIECE, r), Math.max(MIN_PIECE, r), Math.max(MIN_PIECE, h), seg]} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

/** The box itself, for a kind with no model of its own. */
export function PlainBox({ size, color }: { size: SizeCm; color: string }) {
  return <Box size={[size.w, size.h, size.d]} at={[0, size.h / 2, 0]} color={color} />
}
