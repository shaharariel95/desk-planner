import { useId } from 'react'
import { DEFAULT_KEYBOARD, DEFAULT_MOUSE } from '../data/workstation'
import type { Desk, DeskMaterial, Workstation } from '../domain/model'
import type { Action, EditorState } from '../state/actions'
import { AngleInput } from './AngleInput'
import { ColourField } from './ColourField'
import { ComputersForm } from './ComputersForm'
import { LengthInput } from './LengthInput'
import { MonitorsForm } from './MonitorsForm'
import { SelectField } from './SelectField'
import { UnderDeskForm } from './UnderDeskForm'

const MATERIALS: { value: DeskMaterial; label: string }[] = [
  { value: 'chipboard', label: 'Chipboard' },
  { value: 'plywood', label: 'Plywood or solid wood' },
  { value: 'steel-frame', label: 'Steel frame' },
]

const LEG_TYPES: { value: Desk['legs']['type']; label: string }[] = [
  { value: 'frame', label: 'Frame legs' },
  { value: 'panel', label: 'Panel sides' },
  { value: 'pedestal', label: 'Pedestal' },
  { value: 'sitstand', label: 'Sit-stand columns' },
]

const DEFAULT_CHAIR = { w: 50, d: 50, seatHeight: 45 }

interface WorkstationFormProps {
  state: EditorState
  workstation: Workstation
  dispatch: (action: Action) => void
}

export function WorkstationForm({ state, workstation: ws, dispatch }: WorkstationFormProps) {
  const nameId = useId()
  const chairId = useId()
  const keyboardId = useId()
  const mouseId = useId()
  const holesId = useId()
  const { units } = state
  const { desk } = ws
  const updateDesk = (patch: Partial<Desk>): void => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { desk: { ...desk, ...patch } } })
  const updateLegs = (patch: Partial<Desk['legs']>): void => updateDesk({ legs: { ...desk.legs, ...patch } })
  const { chair } = ws
  const updateChair = (next: Workstation['chair']): void => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { chair: next } })
  const height = desk.height
  const wing = desk.wing ?? { side: 'right' as const, length: desk.depth + 60, depth: 60 }

  return (
    <section className="panel-section" aria-labelledby="selected-heading">
      <h2 id="selected-heading">Selected: {ws.label}</h2>
      <div className="field">
        <label htmlFor={nameId}>Name</label>
        <input
          id={nameId}
          type="text"
          value={ws.label}
          onChange={(e) => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { label: e.currentTarget.value } })}
        />
      </div>

      <div className="field-row">
        <LengthInput
          label="From the left wall"
          valueCm={ws.placement.x}
          units={units}
          onChange={(x) => dispatch({ type: 'moveWorkstation', id: ws.id, x, y: ws.placement.y })}
        />
        <LengthInput
          label="From the back wall"
          valueCm={ws.placement.y}
          units={units}
          onChange={(y) => dispatch({ type: 'moveWorkstation', id: ws.id, x: ws.placement.x, y })}
        />
      </div>

      <fieldset className="opening">
        <legend>Desk</legend>
        <div className="field-row">
          <SelectField
            label="Shape"
            value={desk.shape}
            options={[
              { value: 'rect', label: 'Rectangle' },
              { value: 'L', label: 'L-shaped' },
            ]}
            onChange={(shape) => updateDesk(shape === 'L' ? { shape, wing } : { shape })}
          />
          <SelectField label="Material" value={desk.material} options={MATERIALS} onChange={(material) => updateDesk({ material })} />
        </div>
        <div className="field-row">
          <LengthInput label="Width" valueCm={desk.width} units={units} min={1} onChange={(width) => updateDesk({ width })} />
          <LengthInput label="Depth" valueCm={desk.depth} units={units} min={1} onChange={(depth) => updateDesk({ depth })} />
          <LengthInput label="Top thickness" valueCm={desk.thickness} units={units} min={1} onChange={(thickness) => updateDesk({ thickness })} />
        </div>
        <div className="field-row">
          <ColourField label="Desk top colour" value={desk.color} onChange={(color) => updateDesk({ color })} />
        </div>
        {desk.shape === 'L' && (
          <div className="field-row">
            <SelectField
              label="Wing side"
              value={wing.side}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
              onChange={(side) => updateDesk({ wing: { ...wing, side } })}
            />
            <LengthInput label="Wing length" valueCm={wing.length} units={units} min={1} onChange={(length) => updateDesk({ wing: { ...wing, length } })} />
            <LengthInput label="Wing width" valueCm={wing.depth} units={units} min={1} onChange={(d) => updateDesk({ wing: { ...wing, depth: d } })} />
          </div>
        )}
        <div className="field-row">
          <SelectField
            label="Height"
            value={typeof height === 'number' ? 'fixed' : 'sitstand'}
            options={[
              { value: 'fixed', label: 'Fixed' },
              { value: 'sitstand', label: 'Sit-stand' },
            ]}
            onChange={(mode) => {
              const h = typeof height === 'number' ? height : height.min
              updateDesk({ height: mode === 'fixed' ? h : { min: Math.min(h, 65), max: 125 } })
            }}
          />
          {typeof height === 'number' ? (
            <LengthInput label="Top height" valueCm={height} units={units} min={1} onChange={(h) => updateDesk({ height: h })} />
          ) : (
            <>
              <LengthInput label="Lowest top height" valueCm={height.min} units={units} min={1} onChange={(min) => updateDesk({ height: { ...height, min } })} />
              <LengthInput label="Highest top height" valueCm={height.max} units={units} min={1} onChange={(max) => updateDesk({ height: { ...height, max } })} />
            </>
          )}
        </div>
        <div className="field-row">
          <SelectField label="Legs" value={desk.legs.type} options={LEG_TYPES} onChange={(type) => updateLegs({ type })} />
          <LengthInput label="Leg width" valueCm={desk.legs.width} units={units} min={1} onChange={(width) => updateLegs({ width })} />
          <LengthInput label="Leg depth" valueCm={desk.legs.depth} units={units} min={1} onChange={(d) => updateLegs({ depth: d })} />
        </div>
        <div className="field-row">
          <LengthInput label="Legs in from the ends" valueCm={desk.legs.insetFromEnds} units={units} onChange={(insetFromEnds) => updateLegs({ insetFromEnds })} />
          <LengthInput label="Legs in from the back" valueCm={desk.legs.offsetFromBack} units={units} onChange={(offsetFromBack) => updateLegs({ offsetFromBack })} />
        </div>
        {desk.legs.type === 'panel' && (
          <div className="check">
            <input
              id={holesId}
              type="checkbox"
              checked={desk.legs.pattern === 'holes'}
              onChange={(e) => updateLegs({ pattern: e.currentTarget.checked ? 'holes' : 'solid' })}
            />
            <label htmlFor={holesId}>Holes through the panels</label>
          </div>
        )}
      </fieldset>

      <fieldset className="opening">
        <legend>Monitor position</legend>
        <div className="field-row">
          <LengthInput
            label="Right of desk centre"
            valueCm={ws.monitorGroup.centreOffset}
            units={units}
            onChange={(centreOffset) => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { monitorGroup: { ...ws.monitorGroup, centreOffset } } })}
          />
          <LengthInput
            label="Arm screen from back edge"
            valueCm={ws.monitorGroup.setback}
            units={units}
            onChange={(setback) => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { monitorGroup: { ...ws.monitorGroup, setback } } })}
          />
        </div>
      </fieldset>

      <MonitorsForm state={state} workstation={ws} dispatch={dispatch} />
      <ComputersForm state={state} workstation={ws} dispatch={dispatch} />
      <UnderDeskForm state={state} workstation={ws} dispatch={dispatch} />

      <fieldset className="opening">
        <legend>Chair</legend>
        <div className="check">
          <input
            id={chairId}
            type="checkbox"
            checked={ws.chair !== null}
            onChange={(e) => updateChair(e.currentTarget.checked ? DEFAULT_CHAIR : null)}
          />
          <label htmlFor={chairId}>Include a chair</label>
        </div>
        {chair && (
          <div className="field-row">
            <LengthInput label="Chair width" valueCm={chair.w} units={units} min={1} onChange={(w) => updateChair({ ...chair, w })} />
            <LengthInput label="Chair depth" valueCm={chair.d} units={units} min={1} onChange={(d) => updateChair({ ...chair, d })} />
            <LengthInput label="Seat height" valueCm={chair.seatHeight} units={units} min={1} onChange={(seatHeight) => updateChair({ ...chair, seatHeight })} />
          </div>
        )}
      </fieldset>

      <fieldset className="opening">
        <legend>Keyboard and mouse</legend>
        <div className="check">
          <input
            id={keyboardId}
            type="checkbox"
            checked={ws.keyboard !== null}
            onChange={(e) => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { keyboard: e.currentTarget.checked ? { ...DEFAULT_KEYBOARD } : null } })}
          />
          <label htmlFor={keyboardId}>Include a keyboard</label>
        </div>
        <div className="check">
          <input
            id={mouseId}
            type="checkbox"
            checked={ws.mouse !== null}
            onChange={(e) => dispatch({ type: 'updateWorkstation', id: ws.id, patch: { mouse: e.currentTarget.checked ? { ...DEFAULT_MOUSE } : null } })}
          />
          <label htmlFor={mouseId}>Include a mouse</label>
        </div>
      </fieldset>

      <div className="field-row field-row-end">
        <AngleInput
          label="Angle"
          valueDeg={ws.placement.rotation}
          onChange={(rotation, gesture) => dispatch({ type: 'turnWorkstation', id: ws.id, rotation, gesture })}
        />
        <button type="button" onClick={() => dispatch({ type: 'rotateWorkstation', id: ws.id, step: 90 })}>
          Rotate 90°
        </button>
      </div>
      <div className="button-row">
        <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeWorkstation', id: ws.id })}>
          Remove {ws.label}
        </button>
      </div>
    </section>
  )
}
