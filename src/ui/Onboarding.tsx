import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MAX_MONITORS, MONITORS, monitorById } from '../data/monitors'
import type { Computer, Wall } from '../domain/model'
import type { OnboardingAnswers, RoomAnswer } from '../domain/presets/onboarding'
import type { Units } from '../domain/units'
import { AgentLink } from './AgentLink'
import { LengthInput } from './LengthInput'
import { ModelSelect } from './MonitorsForm'
import { SelectField } from './SelectField'
import './Onboarding.css'

interface OnboardingProps {
  units: Units
  onUnits: (units: Units) => void
  onFinish: (answers: OnboardingAnswers) => void
  onDemo: () => void
  onSkip: () => void
}

const STEPS = ['Your room', 'Doors and windows', 'Your desk', 'Monitors', 'Computers'] as const
const MAX_COMPUTERS = 4

const WALLS: { value: Wall; label: string }[] = [
  { value: 'back', label: 'Back wall' },
  { value: 'right', label: 'Right wall' },
  { value: 'front', label: 'Front wall' },
  { value: 'left', label: 'Left wall' },
]

const COMPUTER_KINDS: { value: Computer['kind']; label: string }[] = [
  { value: 'tower', label: 'Tower' },
  { value: 'mini', label: 'Mini PC' },
  { value: 'laptop', label: 'Laptop' },
]

type Door = NonNullable<OnboardingAnswers['door']>
type WindowAnswer = NonNullable<OnboardingAnswers['window']>
type Desk = NonNullable<OnboardingAnswers['desk']>

export function Onboarding({ units, onUnits, onFinish, onDemo, onSkip }: OnboardingProps) {
  const [step, setStep] = useState(0)
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set())
  const [room, setRoom] = useState<RoomAnswer>({ width: 300, depth: 300, height: 250 })
  const [door, setDoor] = useState<Door>({ wall: 'front', offset: 20, width: 80, height: 200, hinge: 'start', swing: 'in' })
  const [hasWindow, setHasWindow] = useState(false)
  const [windowDraft, setWindowDraft] = useState<WindowAnswer>({ wall: 'back', offset: 50, width: 100, sill: 90, height: 120 })
  const [desk, setDesk] = useState<Desk>({ width: 140, depth: 70, height: 74 })
  const [stature, setStature] = useState(175)
  const [monitors, setMonitors] = useState<string[]>([])
  const [monitorToAdd, setMonitorToAdd] = useState(MONITORS[0]?.id ?? 'custom')
  const [computers, setComputers] = useState<Computer['kind'][]>([])
  const [computerToAdd, setComputerToAdd] = useState<Computer['kind']>('tower')
  const heading = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(true)

  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false
      return
    }
    heading.current?.focus()
  }, [step])

  const answers = (done: ReadonlySet<number>): OnboardingAnswers => ({
    room: done.has(0) ? null : room,
    door: done.has(1) ? null : door,
    window: done.has(1) || !hasWindow ? null : windowDraft,
    desk: done.has(2) ? null : desk,
    stature: done.has(2) ? null : stature,
    monitors: done.has(3) ? [] : monitors,
    computers: done.has(4) ? [] : computers.map((kind) => ({ kind })),
  })

  const advance = (nextSkipped: ReadonlySet<number>): void => {
    setSkipped(nextSkipped)
    if (step === STEPS.length - 1) {
      onFinish(answers(nextSkipped))
    } else {
      setStep(step + 1)
    }
  }

  const withStep = (on: boolean): ReadonlySet<number> => {
    const next = new Set(skipped)
    if (on) {
      next.add(step)
    } else {
      next.delete(step)
    }
    return next
  }

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    advance(withStep(false))
  }

  const deskSkipped = skipped.has(2)
  const last = step === STEPS.length - 1

  return (
    <main className="onboarding">
      <p className="onboarding-agent">
        <AgentLink />
      </p>
      <header className="onboarding-header">
        <h1>Desk Planner</h1>
        <div className="button-row">
          <button type="button" className="quiet" onClick={onDemo}>
            Try the demo instead
          </button>
          <button type="button" className="quiet" onClick={onSkip}>
            Skip setup
          </button>
        </div>
      </header>
      <form className="onboarding-step" onSubmit={submit}>
        <p className="hint">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2 ref={heading} tabIndex={-1}>
          {STEPS[step]}
        </h2>
        {step === 0 && (
          <>
            <p>Answer a few questions and Desk Planner draws your room to scale. You can change everything later.</p>
            <SelectField
              label="Units"
              value={units}
              options={[
                { value: 'cm', label: 'Centimetres' },
                { value: 'in', label: 'Inches' },
              ]}
              onChange={onUnits}
            />
            <div className="field-row">
              <LengthInput label="Width" valueCm={room.width} units={units} min={1} onChange={(width) => setRoom({ ...room, width })} />
              <LengthInput label="Depth" valueCm={room.depth} units={units} min={1} onChange={(depth) => setRoom({ ...room, depth })} />
              <LengthInput label="Height" valueCm={room.height} units={units} min={1} onChange={(height) => setRoom({ ...room, height })} />
            </div>
            <p className="hint">Width runs along the wall you think of as the back wall.</p>
          </>
        )}
        {step === 1 && (
          <>
            <fieldset className="opening">
              <legend>Door</legend>
              <SelectField label="Wall" value={door.wall} options={WALLS} onChange={(wall) => setDoor({ ...door, wall })} />
              <div className="field-row">
                <LengthInput label="From the left corner" valueCm={door.offset} units={units} min={0} onChange={(offset) => setDoor({ ...door, offset })} />
                <LengthInput label="Width" valueCm={door.width} units={units} min={1} onChange={(width) => setDoor({ ...door, width })} />
              </div>
              <div className="field-row">
                <SelectField
                  label="Hinges on the"
                  value={door.hinge}
                  options={[
                    { value: 'start', label: 'Left' },
                    { value: 'end', label: 'Right' },
                  ]}
                  onChange={(hinge) => setDoor({ ...door, hinge })}
                />
                <SelectField
                  label="Opens"
                  value={door.swing}
                  options={[
                    { value: 'in', label: 'Into the room' },
                    { value: 'out', label: 'Out of the room' },
                  ]}
                  onChange={(swing) => setDoor({ ...door, swing })}
                />
              </div>
              <p className="hint">Stand inside the room facing the wall, and measure from its left corner.</p>
            </fieldset>
            <label className="check">
              <input type="checkbox" checked={hasWindow} onChange={(e) => setHasWindow(e.currentTarget.checked)} />
              There is a window
            </label>
            {hasWindow && (
              <fieldset className="opening">
                <legend>Window</legend>
                <SelectField label="Wall" value={windowDraft.wall} options={WALLS} onChange={(wall) => setWindowDraft({ ...windowDraft, wall })} />
                <div className="field-row">
                  <LengthInput label="From the left corner" valueCm={windowDraft.offset} units={units} min={0} onChange={(offset) => setWindowDraft({ ...windowDraft, offset })} />
                  <LengthInput label="Width" valueCm={windowDraft.width} units={units} min={1} onChange={(width) => setWindowDraft({ ...windowDraft, width })} />
                  <LengthInput label="Sill height" valueCm={windowDraft.sill} units={units} min={0} onChange={(sill) => setWindowDraft({ ...windowDraft, sill })} />
                </div>
              </fieldset>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <div className="field-row">
              <LengthInput label="Desk width" valueCm={desk.width} units={units} min={1} onChange={(width) => setDesk({ ...desk, width })} />
              <LengthInput label="Desk depth" valueCm={desk.depth} units={units} min={1} onChange={(depth) => setDesk({ ...desk, depth })} />
              <LengthInput label="Desk height" valueCm={desk.height} units={units} min={1} onChange={(height) => setDesk({ ...desk, height })} />
            </div>
            <LengthInput label="Your height" valueCm={stature} units={units} min={1} onChange={setStature} />
            <p className="hint">Your height sets your seated eye level, for the screen height check.</p>
          </>
        )}
        {step === 3 && (
          <>
            {deskSkipped && <p className="hint">You skipped the desk, so monitors have nowhere to go. Go back to add a desk, or carry on.</p>}
            <ModelSelect label="Monitor to add" value={monitorToAdd} onChange={setMonitorToAdd} />
            <div className="button-row">
              <button type="button" disabled={monitors.length >= MAX_MONITORS} onClick={() => setMonitors([...monitors, monitorToAdd])}>
                Add monitor
              </button>
            </div>
            <ol className="onboarding-list">
              {monitors.map((id, i) => (
                <li key={`${id}-${i}`}>
                  <span>{monitorById(id)?.label ?? 'Custom monitor'}</span>
                  <button type="button" className="quiet" onClick={() => setMonitors(monitors.filter((_, j) => j !== i))}>
                    Remove monitor {i + 1}
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
        {step === 4 && (
          <>
            {deskSkipped && <p className="hint">You skipped the desk, so computers have nowhere to go. Go back to add a desk, or carry on.</p>}
            <SelectField label="Computer to add" value={computerToAdd} options={COMPUTER_KINDS} onChange={setComputerToAdd} />
            <div className="button-row">
              <button type="button" disabled={computers.length >= MAX_COMPUTERS} onClick={() => setComputers([...computers, computerToAdd])}>
                Add computer
              </button>
            </div>
            <ol className="onboarding-list">
              {computers.map((kind, i) => (
                <li key={`${kind}-${i}`}>
                  <span>
                    Computer {i + 1}: {COMPUTER_KINDS.find((k) => k.value === kind)?.label}
                  </span>
                  <button type="button" className="quiet" onClick={() => setComputers(computers.filter((_, j) => j !== i))}>
                    Remove computer {i + 1}
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
        <div className="button-row onboarding-nav">
          {step > 0 && (
            <button type="button" className="quiet" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          <button type="button" className="quiet" onClick={() => advance(withStep(true))}>
            Skip this step
          </button>
          <button type="submit" className="primary">
            {last ? 'Make my plan' : 'Next'}
          </button>
        </div>
      </form>
    </main>
  )
}
