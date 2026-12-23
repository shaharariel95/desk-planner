import { COLOURS as C } from './colours'
import { Box, Rounded, type SizeCm } from './parts'

/** Bezel and screen at the front of the panel box, the back housing bulging behind; works the same in portrait. */
export function MonitorPanel({ w, d, h }: SizeCm) {
  const bezel = Math.min(1.8, d * 0.4)
  const border = Math.min(0.6, w / 10, h / 10)
  const front = d / 2 - bezel / 2
  const bulge = d - bezel
  return (
    <group>
      <Rounded size={[w, h, bezel]} at={[0, h / 2, front]} color={C.black} r={0.5} />
      <Box size={[w - 2 * border, h - 3 * border, 0.1]} at={[0, h / 2 + border / 2, d / 2 - 0.05]} color={C.screen} />
      <Rounded size={[w * 0.45, h * 0.5, bulge]} at={[0, h / 2, -d / 2 + bulge / 2]} color={C.graphite} r={1} />
    </group>
  )
}

/** The foot plate and the neck that rises to the panel's bottom edge. */
export function MonitorStand({ w, d, h }: SizeCm) {
  const plate = Math.min(1, h)
  const neckD = Math.min(1.6, d / 4)
  const neckW = Math.min(5, w * 0.5)
  const neckZ = Math.max(-d / 2 + neckD / 2, d / 2 - 4)
  return (
    <group>
      <Rounded size={[w, plate, d]} at={[0, plate / 2, 0]} color={C.steel} r={0.5} />
      {h > plate && <Box size={[neckW, h - plate, neckD]} at={[0, plate + (h - plate) / 2, neckZ]} color={C.steel} />}
    </group>
  )
}
