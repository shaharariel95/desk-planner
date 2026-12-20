import { useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import type { Box2 } from '../../domain/geometry/box'
import type { Room, Vec2 } from '../../domain/model'
import { snapPosition, type SnapOptions } from '../../domain/snap'

export interface DragPreview {
  id: string
  x: number
  y: number
}

interface DragStart {
  id: string
  pointer: Vec2
  client: Vec2
  dragging: boolean
  armed: boolean
  timer: ReturnType<typeof setTimeout> | null
  origin: Box2
  others: Box2[]
}

const DRAG_THRESHOLD_PX = 3
export const LONG_PRESS_MS = 350
const TOUCH_SLOP_PX = 10

export function toSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): Vec2 {
  const matrix = svg.getScreenCTM()
  if (!matrix) {
    return { x: clientX, y: clientY }
  }
  const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
  return { x: p.x, y: p.y }
}

export function useDrag(
  svgRef: RefObject<SVGSVGElement | null>,
  room: Room,
  snap: SnapOptions,
  onCommit: (id: string, x: number, y: number) => void,
) {
  const start = useRef<DragStart | null>(null)
  const [preview, setPreview] = useState<DragPreview | null>(null)

  const cancel = (): void => {
    if (start.current?.timer) {
      clearTimeout(start.current.timer)
    }
    start.current = null
    setPreview(null)
  }

  const positionFor = (e: ReactPointerEvent): DragPreview | null => {
    const s = start.current
    const svg = svgRef.current
    if (!s || !svg) {
      return null
    }
    const distance = Math.hypot(e.clientX - s.client.x, e.clientY - s.client.y)
    if (!s.armed) {
      if (distance > TOUCH_SLOP_PX) {
        cancel()
      }
      return null
    }
    if (distance >= DRAG_THRESHOLD_PX) {
      s.dragging = true
    }
    if (!s.dragging) {
      return null
    }
    const p = toSvgPoint(svg, e.clientX, e.clientY)
    const moved = { ...s.origin, x: s.origin.x + p.x - s.pointer.x, y: s.origin.y + p.y - s.pointer.y }
    const snapped = snapPosition(moved, s.others, room, snap)
    return { id: s.id, x: Math.round(snapped.x * 10) / 10, y: Math.round(snapped.y * 10) / 10 }
  }

  const begin = (e: ReactPointerEvent, id: string, origin: Box2, others: Box2[]): void => {
    const svg = svgRef.current
    if (!svg || e.button !== 0) {
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    const touch = e.pointerType === 'touch'
    const s: DragStart = {
      id,
      pointer: toSvgPoint(svg, e.clientX, e.clientY),
      client: { x: e.clientX, y: e.clientY },
      dragging: false,
      armed: !touch,
      timer: null,
      origin,
      others,
    }
    if (touch) {
      s.timer = setTimeout(() => {
        s.armed = true
      }, LONG_PRESS_MS)
    }
    start.current = s
  }

  const move = (e: ReactPointerEvent): void => {
    const next = positionFor(e)
    if (next) {
      setPreview(next)
    }
  }

  const end = (e: ReactPointerEvent): void => {
    const next = positionFor(e)
    const s = start.current
    cancel()
    if (next && s && (next.x !== s.origin.x || next.y !== s.origin.y)) {
      onCommit(next.id, next.x, next.y)
    }
  }

  return { preview, begin, move, end }
}
