import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { sizePair } from '../../domain/describe'
import type { InsertContext, InsertEntry, InsertGroup, InsertResult } from './catalogue'

type Inserted = Extract<InsertResult, { ok: true }>

interface InsertMenuProps {
  group: InsertGroup
  ctx: InsertContext
  icon: ReactNode
  open: boolean
  onOpenChange(open: boolean): void
  onInsert(result: Inserted): void
  tabIndex: 0 | -1
  buttonRef: RefObject<HTMLButtonElement | null>
  onButtonKeyDown?(e: KeyboardEvent<HTMLButtonElement>): void
  /** The side the menu flies out to; the arrow pointing there opens it. */
  opensTo?: 'below' | 'right'
}

export function InsertMenu({ group, ctx, icon, open, onOpenChange, onInsert, tabIndex, buttonRef, onButtonKeyDown, opensTo = 'below' }: InsertMenuProps) {
  const id = useId()
  const wrapper = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const [focusAt, setFocusAt] = useState(0)
  const last = group.entries.length - 1
  const { room } = ctx.state.layout

  useEffect(() => {
    if (open) {
      items.current[focusAt]?.focus()
    }
  }, [open, focusAt])

  useEffect(() => {
    if (!open) {
      return
    }
    const away = (e: PointerEvent): void => {
      if (e.target instanceof Node && !wrapper.current?.contains(e.target)) {
        onOpenChange(false)
      }
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open, onOpenChange])

  const openAt = (index: number): void => {
    setFocusAt(index)
    onOpenChange(true)
  }
  const close = (): void => {
    onOpenChange(false)
    buttonRef.current?.focus()
  }
  const activate = (entry: InsertEntry): void => {
    const result = entry.build(ctx)
    if (!result.ok) {
      return
    }
    onInsert(result)
    close()
  }

  const onButtonKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    const below = opensTo === 'below'
    if (e.key === 'Enter' || e.key === ' ' || e.key === (below ? 'ArrowDown' : 'ArrowRight')) {
      e.preventDefault()
      openAt(0)
    } else if (below && e.key === 'ArrowUp') {
      e.preventDefault()
      openAt(last)
    } else {
      onButtonKeyDown?.(e)
    }
  }

  const onItemKey = (e: KeyboardEvent<HTMLButtonElement>, index: number, entry: InsertEntry): void => {
    const moves: Record<string, number> = { ArrowDown: index === last ? 0 : index + 1, ArrowUp: index === 0 ? last : index - 1, Home: 0, End: last }
    const to = moves[e.key]
    if (to !== undefined) {
      e.preventDefault()
      setFocusAt(to)
      items.current[to]?.focus()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      activate(entry)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'Tab') {
      onOpenChange(false)
    }
  }

  return (
    <div ref={wrapper} className={`insert-menu opens-${opensTo}`}>
      <button
        ref={buttonRef}
        id={`${id}-button`}
        type="button"
        className="insert-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        tabIndex={tabIndex}
        onClick={() => (open ? onOpenChange(false) : openAt(0))}
        onKeyDown={onButtonKey}
      >
        {icon}
        <span className="insert-button-label">{group.label}</span>
      </button>
      {open && (
        <div id={`${id}-menu`} role="menu" aria-labelledby={`${id}-button`} className="insert-panel">
          {group.entries.map((entry, index) => {
            const result = entry.build(ctx)
            const size = entry.size(room)
            const itemId = `${id}-${entry.id}`
            return (
              <button
                key={entry.id}
                ref={(el) => {
                  items.current[index] = el
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className="insert-item"
                aria-labelledby={size ? `${itemId}-label ${itemId}-size` : `${itemId}-label`}
                aria-disabled={result.ok ? undefined : true}
                aria-describedby={result.ok ? undefined : `${itemId}-why`}
                onClick={() => activate(entry)}
                onKeyDown={(e) => onItemKey(e, index, entry)}
              >
                <span id={`${itemId}-label`}>{entry.label}</span>
                {size && (
                  <span id={`${itemId}-size`} className="figures">
                    {sizePair(size.w, size.h, ctx.state.units, '×')}
                  </span>
                )}
                {!result.ok && (
                  <span id={`${itemId}-why`} className="insert-why">
                    {result.reason}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
