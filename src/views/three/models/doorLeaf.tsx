import { COLOURS as C } from './colours'
import { Box, Cyl } from './parts'

const HANDLE_HEIGHT = 100
const PANEL_INSET = 8
const RAISE = 0.6

/** A door leaf in cm, its hinge edge on x = 0: two raised panels on each face, lever handles both sides and two hinges. */
export function DoorLeafDetail({ w, h, t }: { w: number; h: number; t: number }) {
  const panelW = Math.max(0.1, w - 2 * PANEL_INSET)
  const panelH = h * 0.38
  const handleY = Math.min(HANDLE_HEIGHT, h / 2)
  const handleX = Math.max(w / 2, w - 7)
  return (
    <group>
      <Box size={[w, h, t]} at={[w / 2, h / 2, 0]} color={C.door} />
      {[h * 0.73, h * 0.27].flatMap((y) =>
        [-1, 1].map((side) => <Box key={`${y}${side}`} size={[panelW, panelH, RAISE]} at={[w / 2, y, side * (t / 2 + RAISE / 2)]} color={C.white} />),
      )}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Cyl r={2.5} h={1} at={[handleX, handleY, side * (t / 2 + 0.5)]} rot={[Math.PI / 2, 0, 0]} color={C.alu} />
          <Box size={[12, 1.6, 1.6]} at={[handleX - 5, handleY, side * (t / 2 + 2.2)]} color={C.alu} />
        </group>
      ))}
      {[0.12, 0.88].map((f) => (
        <Cyl key={f} r={0.9} h={10} at={[0, h * f, 0]} color={C.alu} />
      ))}
    </group>
  )
}
