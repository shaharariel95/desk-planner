import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Vec2 } from '../../domain/model'
import { toSvgPoint } from './useDrag'

const DRAG_THRESHOLD_PX = 3

interface GestureDragOptions<T> {
  /** `delta` is in plan centimetres from where the pointer went down. */
  onMove(start: T, delta: Vec2, gesture: string): void
  onCancel(start: T, gesture: string): void
}

interface Active<T> {
  start: T
  gesture: string
  svg: SVGSVGElement
  pointer: Vec2
  client: Vec2
  moving: boolean
}

let gestures = 0

/** A live drag that reports each move under one gesture id; Escape sends it back. */
export function useGestureDrag<T>({ onMove, onCancel }: GestureDragOptions<T>) {
  const active = useRef<Active<T> | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) {
      return undefined
    }
    // Capture phase, so Escape puts things back before the plan's own Escape clears the selection.
    const onKey = (e: KeyboardEvent): void => {
      const a = active.current
      if (e.key !== 'Escape' || !a) {
        return
      }
      e.stopPropagation()
      onCancel(a.start, a.gesture)
      active.current = null
      setDragging(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [dragging, onCancel])

  const begin = (e: PointerEvent<Element>, start: T): void => {
    const svg = e.currentTarget instanceof SVGElement ? e.currentTarget.ownerSVGElement : null
    if (e.button !== 0 || !svg) {
      return
    }
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    active.current = {
      start,
      gesture: `gesture-${++gestures}`,
      svg,
      pointer: toSvgPoint(svg, e.clientX, e.clientY),
      client: { x: e.clientX, y: e.clientY },
      moving: false,
    }
    setDragging(true)
  }

  const move = (e: PointerEvent<Element>): void => {
    const a = active.current
    if (!a) {
      return
    }
    if (!a.moving && Math.hypot(e.clientX - a.client.x, e.clientY - a.client.y) < DRAG_THRESHOLD_PX) {
      return
    }
    a.moving = true
    const p = toSvgPoint(a.svg, e.clientX, e.clientY)
    onMove(a.start, { x: p.x - a.pointer.x, y: p.y - a.pointer.y }, a.gesture)
  }

  const end = (): void => {
    active.current = null
    setDragging(false)
  }

  return { begin, move, end }
}
