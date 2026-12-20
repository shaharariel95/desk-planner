import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Room, Vec2 } from '../../domain/model'
import { roomWalls, wallRef } from '../../domain/walls'
import type { Action } from '../../state/actions'
import { toSvgPoint } from './useDrag'
import { useScreenScale } from './useScreenScale'

const HANDLE_PX = 6
const HIT_PX = 12
const ADD_PX = 5

interface CornerHandlesProps {
  room: Room
  dispatch: (action: Action) => void
}

interface CornerDrag {
  id: string
  gesture: string
  start: Vec2
}

let gestures = 0

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

export function CornerHandles({ room, dispatch }: CornerHandlesProps) {
  const group = useRef<SVGGElement | null>(null)
  const pxPerCm = useScreenScale(group)
  const drag = useRef<CornerDrag | null>(null)
  const [dragging, setDragging] = useState(false)
  const px = (n: number): number => n / pxPerCm

  useEffect(() => {
    if (!dragging) {
      return undefined
    }
    // Capture phase, so Escape puts the corner back before the plan's own Escape handling.
    const onKey = (e: globalThis.KeyboardEvent): void => {
      const d = drag.current
      if (e.key !== 'Escape' || !d) {
        return
      }
      e.stopPropagation()
      dispatch({ type: 'moveCorner', id: d.id, to: d.start, gesture: d.gesture })
      drag.current = null
      setDragging(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [dragging, dispatch])

  const walls = roomWalls(room)

  const onKeyDown = (e: KeyboardEvent, id: string, at: Vec2): void => {
    const arrow = ARROWS[e.key]
    if (arrow) {
      e.preventDefault()
      const step = e.shiftKey ? 10 : 1
      dispatch({ type: 'moveCorner', id, to: { x: at.x + arrow[0] * step, y: at.y + arrow[1] * step } })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      dispatch({ type: 'removeCorner', id })
    }
  }

  const onPointerDown = (e: PointerEvent<SVGCircleElement>, id: string, at: Vec2): void => {
    if (e.button !== 0) {
      return
    }
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id, gesture: `corner-${++gestures}`, start: at }
    setDragging(true)
  }

  const onPointerMove = (e: PointerEvent<SVGCircleElement>): void => {
    const d = drag.current
    const svg = e.currentTarget.ownerSVGElement
    if (!d || !svg) {
      return
    }
    const p = toSvgPoint(svg, e.clientX, e.clientY)
    dispatch({ type: 'moveCorner', id: d.id, to: { x: Math.round(p.x), y: Math.round(p.y) }, gesture: d.gesture })
  }

  const onPointerEnd = (): void => {
    drag.current = null
    setDragging(false)
  }

  return (
    <g ref={group} className="corner-handles" data-no-export="">
      {walls.map((w) => {
        const mid = { x: (w.start.x + w.end.x) / 2, y: (w.start.y + w.end.y) / 2 }
        return (
          <g
            key={`add-${w.id}`}
            role="button"
            tabIndex={0}
            className="corner-add"
            aria-label={`Add a corner to ${wallRef(w.name)}`}
            onClick={() => dispatch({ type: 'splitWall', wall: w.id })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                dispatch({ type: 'splitWall', wall: w.id })
              }
            }}
          >
            <circle cx={mid.x} cy={mid.y} r={px(HIT_PX)} className="corner-hit" />
            <circle cx={mid.x} cy={mid.y} r={px(ADD_PX)} className="corner-add-dot" style={{ strokeWidth: px(1) }} />
          </g>
        )
      })}
      {walls.map((w, i) => {
        const prev = walls[(i - 1 + walls.length) % walls.length]!
        const at = w.start
        return (
          <g
            key={`corner-${w.id}`}
            role="button"
            tabIndex={0}
            className="corner-handle"
            aria-label={`Corner of ${wallRef(prev.name)} and ${wallRef(w.name)}, at ${Math.round(at.x)}, ${Math.round(at.y)}`}
            onKeyDown={(e) => onKeyDown(e, w.id, at)}
          >
            <circle
              cx={at.x}
              cy={at.y}
              r={px(HIT_PX)}
              className="corner-hit"
              onPointerDown={(e) => onPointerDown(e, w.id, at)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            />
            <circle cx={at.x} cy={at.y} r={px(HANDLE_PX)} className="corner-dot" style={{ strokeWidth: px(1.5) }} />
          </g>
        )
      })}
    </g>
  )
}
