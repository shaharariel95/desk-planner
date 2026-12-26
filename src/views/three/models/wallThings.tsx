import { COLOURS as C } from './colours'
import { radiatorColumns } from './geometry'
import { Box, Cyl, Rounded, type PaintedSize, type SizeCm } from './parts'

/** How far a shelf's brackets reach below the plank, which is the shelf's whole box. */
export const BRACKET_DROP = 12

/** A dark frame round a light mount, with a simple two-colour print on it. */
export function Picture({ w, d, h, color = C.frame }: PaintedSize) {
  const frame = Math.min(3, w / 8, h / 8)
  const mount = Math.min(5, w / 8, h / 8)
  const face = d / 2 - Math.min(1, d / 3)
  return (
    <group>
      <Box size={[w, h, 0.5]} at={[0, h / 2, -d / 2 + 0.25]} color={color} />
      <Box size={[w, frame, d]} at={[0, h - frame / 2, 0]} color={color} />
      <Box size={[w, frame, d]} at={[0, frame / 2, 0]} color={color} />
      {[-1, 1].map((sx) => (
        <Box key={sx} size={[frame, h - 2 * frame, d]} at={[(sx * (w - frame)) / 2, h / 2, 0]} color={color} />
      ))}
      <Box size={[w - 2 * frame, h - 2 * frame, 0.2]} at={[0, h / 2, face]} color={C.linen} />
      <Box size={[w - 2 * (frame + mount), (h - 2 * (frame + mount)) * 0.55, 0.2]} at={[0, h / 2 + (h - 2 * (frame + mount)) * 0.225, face + 0.1]} color={C.duvet} />
      <Box size={[w - 2 * (frame + mount), (h - 2 * (frame + mount)) * 0.45, 0.2]} at={[0, h / 2 - (h - 2 * (frame + mount)) * 0.275, face + 0.1]} color={C.leaf} />
    </group>
  )
}

/** A plank on two angled brackets that hang below it. */
export function WallShelf({ w, d, h, color = C.oak }: PaintedSize) {
  const drop = Math.min(BRACKET_DROP, d * 0.6)
  return (
    <group>
      <Box size={[w, h, d]} at={[0, h / 2, 0]} color={color} />
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * w * 0.35, 0, 0]}>
          <Box size={[1.5, drop, 1.5]} at={[0, -drop / 2, -d / 2 + 0.75]} color={C.black} />
          <Box size={[1.5, 1.5, d * 0.7]} at={[0, -0.75, -d / 2 + (d * 0.7) / 2]} color={C.black} />
          <Box size={[1.2, Math.hypot(drop, d * 0.6) * 0.9, 1.2]} at={[0, -drop / 2, -d / 2 + d * 0.3]} color={C.black} rot={[Math.atan2(d * 0.6, drop), 0, 0]} />
        </group>
      ))}
    </group>
  )
}

/** A thin panel with a narrow bezel and a dark screen, on a flat mount against the wall. */
export function Tv({ w, d, h }: SizeCm) {
  const panel = Math.min(3, d * 0.6)
  const bezel = Math.min(1, w / 40)
  return (
    <group>
      <Box size={[w * 0.4, h * 0.4, d - panel]} at={[0, h / 2, -d / 2 + (d - panel) / 2]} color={C.steel} />
      <Rounded size={[w, h, panel]} at={[0, h / 2, d / 2 - panel / 2]} color={C.black} r={0.6} />
      <Box size={[w - 2 * bezel, h - 2 * bezel, 0.1]} at={[0, h / 2, d / 2 - 0.05]} color={C.screen} />
    </group>
  )
}

/** A face plate with a pair of pin holes for each outlet it is wide enough for. */
export function Socket({ w, d, h }: SizeCm) {
  const outlets = Math.max(1, Math.floor(w / Math.max(h, 1)))
  const step = w / outlets
  const pin = Math.min(0.5, h / 16)
  return (
    <group>
      <Rounded size={[w, h, d]} at={[0, h / 2, 0]} color={C.plate} r={Math.min(1, d / 2)} />
      {Array.from({ length: outlets }, (_, i) => {
        const x = -w / 2 + step * (i + 0.5)
        return (
          <group key={i}>
            <Cyl r={Math.min(step, h) * 0.32} h={0.2} at={[x, h / 2, d / 2]} color={C.white} rot={[Math.PI / 2, 0, 0]} />
            {[-1, 1].map((sx) => (
              <Cyl key={sx} r={pin} h={0.3} at={[x + sx * Math.min(step, h) * 0.13, h / 2, d / 2 + 0.05]} color={C.black} rot={[Math.PI / 2, 0, 0]} seg={10} />
            ))}
          </group>
        )
      })}
    </group>
  )
}

/** A face plate with a rocker that stands proud of it. */
export function LightSwitch({ w, d, h }: SizeCm) {
  return (
    <group>
      <Rounded size={[w, h, d * 0.7]} at={[0, h / 2, -d * 0.15]} color={C.plate} r={Math.min(1, d / 3)} />
      <Box size={[w * 0.45, h * 0.6, d * 0.3]} at={[0, h / 2, d / 2 - d * 0.15]} color={C.white} rot={[0.08, 0, 0]} />
    </group>
  )
}

/** Vertical columns about every 6 cm between a top and bottom header, with a valve at one end. */
export function Radiator({ w, d, h }: SizeCm) {
  const columns = radiatorColumns(w)
  const step = w / columns
  const header = Math.min(4, h / 8)
  return (
    <group>
      <Box size={[w, header, d * 0.6]} at={[0, h - header / 2, 0]} color={C.plate} />
      <Box size={[w, header, d * 0.6]} at={[0, header / 2, 0]} color={C.plate} />
      {Array.from({ length: columns }, (_, i) => (
        <Rounded key={i} size={[step * 0.7, h - 2 * header, d]} at={[-w / 2 + step * (i + 0.5), h / 2, 0]} color={C.plate} r={Math.min(1.5, step * 0.3)} />
      ))}
    </group>
  )
}

/** A round pipe along the box's longest side, held by a clip near each end. */
export function Pipe({ w, d, h }: SizeCm) {
  const upright = h >= w
  const length = upright ? h : w
  const r = Math.min(upright ? w : h, d) / 2
  const rot: [number, number, number] = upright ? [0, 0, 0] : [0, 0, Math.PI / 2]
  return (
    <group>
      <Cyl r={r} h={length} at={[0, h / 2, 0]} color={C.alu} rot={rot} seg={16} />
      {[-0.4, 0.4].map((f) => (
        <Cyl key={f} r={r * 1.25} h={Math.min(2, length / 10)} at={upright ? [0, h / 2 + f * length, 0] : [f * length, h / 2, 0]} color={C.white} rot={rot} seg={16} />
      ))}
    </group>
  )
}
