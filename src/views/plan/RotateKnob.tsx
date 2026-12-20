import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { cosDeg, sinDeg } from '../../domain/geometry/angle'
import { quadCentre, type Quad } from '../../domain/geometry/shape'
import type { Rotation } from '../../domain/model'
import { knobAngle } from './knobAngle'
import { toSvgPoint } from './useDrag'

const STEM_PX = 24
const KNOB_PX = 8
const HIT_PX = 12
const READOUT_PX = 11

interface RotateKnobProps {
  shape: Quad
  angle: Rotation
  onTurn: (rotation: Rotation, gesture: string) => void
}

/** Screen px per plan cm; 1 where the browser can't say (tests). */
function useScreenScale(ref: RefObject<SVGGElement | null>): number {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const measure = (): void => {
      const svg = ref.current?.ownerSVGElement
      const matrix = svg && typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null
      const next = matrix && matrix.a > 0 ? matrix.a : 1
      setScale((s) => (Math.abs(s - next) < 1e-6 ? s : next))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })
  return scale
}

interface KnobDrag {
  gesture: string
  start: Rotation
  last: Rotation
}

let gestures = 0

export function RotateKnob({ shape, angle, onTurn }: RotateKnobProps) {
  const group = useRef<SVGGElement | null>(null)
  const pxPerCm = useScreenScale(group)
  const drag = useRef<KnobDrag | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) {
      return undefined
    }
    // Capture phase, so Escape restores the angle before the plan's own Escape clears the selection.
    const onKey = (e: KeyboardEvent): void => {
      const d = drag.current
      if (e.key !== 'Escape' || !d) {
        return
      }
      e.stopPropagation()
      onTurn(d.start, d.gesture)
      drag.current = null
      setDragging(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [dragging, onTurn])

  const px = (n: number): number => n / pxPerCm
  const centre = quadCentre(shape)
  const [bl, br] = shape
  const mid = { x: (bl.x + br.x) / 2, y: (bl.y + br.y) / 2 }
  const away = { x: sinDeg(angle), y: -cosDeg(angle) }
  const knob = { x: mid.x + away.x * px(STEM_PX), y: mid.y + away.y * px(STEM_PX) }
  const readout = { x: knob.x + px(HIT_PX + 4), y: knob.y }

  const onPointerDown = (e: PointerEvent<SVGCircleElement>): void => {
    if (e.button !== 0) {
      return
    }
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { gesture: `knob-${++gestures}`, start: angle, last: angle }
    setDragging(true)
  }

  const onPointerMove = (e: PointerEvent<SVGCircleElement>): void => {
    const d = drag.current
    const svg = e.currentTarget.ownerSVGElement
    if (!d || !svg) {
      return
    }
    const next = knobAngle(centre, toSvgPoint(svg, e.clientX, e.clientY), e.shiftKey)
    if (next !== d.last) {
      d.last = next
      onTurn(next, d.gesture)
    }
  }

  const onPointerEnd = (): void => {
    drag.current = null
    setDragging(false)
  }

  return (
    <g ref={group} className="rotate-knob" data-testid="rotate-knob" data-no-export="" aria-hidden="true">
      <polygon points={shape.map((p) => `${p.x},${p.y}`).join(' ')} className="knob-frame" style={{ strokeWidth: px(1) }} />
      <line x1={mid.x} y1={mid.y} x2={knob.x} y2={knob.y} className="knob-stem" style={{ strokeWidth: px(1) }} />
      <circle cx={knob.x} cy={knob.y} r={px(KNOB_PX)} className="knob-handle" style={{ strokeWidth: px(1.5) }} />
      <circle
        cx={knob.x}
        cy={knob.y}
        r={px(HIT_PX)}
        className="knob-hit"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      />
      {dragging && (
        <text x={readout.x} y={readout.y} className="knob-readout" style={{ fontSize: px(READOUT_PX) }}>
          {angle}°
        </text>
      )}
    </g>
  )
}
