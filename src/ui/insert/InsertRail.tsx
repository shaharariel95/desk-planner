import { createRef, useMemo, useState, type KeyboardEvent } from 'react'
import type { Wall } from '../../domain/model'
import type { Action, EditorState } from '../../state/actions'
import { INSERT_GROUPS, type InsertGroup } from './catalogue'
import { InsertIcon } from './icons'
import { InsertMenu } from './InsertMenu'
import './insert.css'

interface InsertRailProps {
  state: EditorState
  dispatch(action: Action): void
  preferWall: Wall | null
  orientation: 'vertical' | 'horizontal'
}

export function InsertRail({ state, dispatch, preferWall, orientation }: InsertRailProps) {
  const [openId, setOpenId] = useState<InsertGroup['id'] | null>(null)
  const [focusAt, setFocusAt] = useState(0)
  const [announce, setAnnounce] = useState({ text: '', count: 0 })
  const refs = useMemo(() => INSERT_GROUPS.map(() => createRef<HTMLButtonElement>()), [])
  const last = INSERT_GROUPS.length - 1
  const [back, next] = orientation === 'vertical' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']

  const moveTo = (index: number): void => {
    setFocusAt(index)
    refs[index]?.current?.focus()
  }
  const onButtonKey = (e: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const moves: Record<string, number> = { [back]: index === 0 ? last : index - 1, [next]: index === last ? 0 : index + 1, Home: 0, End: last }
    const to = moves[e.key]
    if (to !== undefined) {
      e.preventDefault()
      moveTo(to)
    }
  }

  return (
    <div className={`insert-rail ${orientation}`} role="toolbar" aria-label="Insert" aria-orientation={orientation}>
      {INSERT_GROUPS.map((group, index) => (
        <InsertMenu
          key={group.id}
          group={group}
          ctx={{ state, preferWall }}
          icon={<InsertIcon group={group.id} />}
          open={openId === group.id}
          onOpenChange={(open) => {
            setFocusAt(index)
            setOpenId(open ? group.id : null)
          }}
          onInsert={(result) => {
            dispatch(result.action)
            setAnnounce((a) => ({ text: result.announce, count: a.count + 1 }))
          }}
          tabIndex={focusAt === index ? 0 : -1}
          buttonRef={refs[index]!}
          onButtonKeyDown={(e) => onButtonKey(e, index)}
          opensTo={orientation === 'vertical' ? 'right' : 'below'}
        />
      ))}
      <p className="visually-hidden" aria-live="polite">
        <span key={announce.count}>{announce.text}</span>
      </p>
    </div>
  )
}
