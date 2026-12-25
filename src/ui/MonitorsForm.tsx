import { useId, useState } from 'react'
import { CUSTOM_MONITOR, MAX_MONITORS, MONITORS, monitorById, resolveMonitorSpec, type CatalogueMonitor } from '../data/monitors'
import { angleFacingYou } from '../domain/facing'
import { MAX_MONITOR_ANGLE, type Monitor, type MonitorSpec, type Workstation } from '../domain/model'
import type { Action, EditorState } from '../state/actions'
import { LengthInput } from './LengthInput'
import { NumberField } from './NumberField'
import { SelectField } from './SelectField'

const CUSTOM = 'custom'
const BRANDS = [...new Set(MONITORS.map((m) => m.brand))]

function specOf(c: CatalogueMonitor): MonitorSpec {
  const { id: _id, brand: _brand, model: _model, source: _source, checked: _checked, note: _note, ...spec } = c
  return spec
}

export function ModelSelect({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        {BRANDS.map((brand) => (
          <optgroup key={brand} label={brand}>
            {MONITORS.filter((m) => m.brand === brand).map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={CUSTOM}>Custom monitor</option>
      </select>
    </div>
  )
}

interface MonitorsFormProps {
  state: EditorState
  workstation: Workstation
  dispatch: (action: Action) => void
}

export function MonitorsForm({ state, workstation: ws, dispatch }: MonitorsFormProps) {
  const [toAdd, setToAdd] = useState<string>(MONITORS[0]?.id ?? CUSTOM)
  const { units } = state
  const full = ws.monitors.length >= MAX_MONITORS

  const add = (): void => {
    const base = { id: crypto.randomUUID(), mount: 'stand' as const, orientation: 'landscape' as const }
    const monitor: Monitor = toAdd === CUSTOM ? { ...base, custom: CUSTOM_MONITOR } : { ...base, catalogueId: toAdd }
    dispatch({ type: 'addMonitor', workstationId: ws.id, monitor })
  }

  return (
    <fieldset className="opening">
      <legend>Monitors</legend>
      {ws.monitors.length === 0 && <p className="hint">No monitors yet. Pick one from the list, or enter your own.</p>}
      {ws.monitors.map((m, index) => {
        const update = (patch: Partial<Omit<Monitor, 'id'>>): void => dispatch({ type: 'updateMonitor', workstationId: ws.id, id: m.id, patch })
        const spec = resolveMonitorSpec(m)
        const source = m.catalogueId ? monitorById(m.catalogueId) : undefined
        const custom = !m.catalogueId && m.custom ? m.custom : null
        const updateCustom = (patch: Partial<MonitorSpec>): void => {
          if (custom) {
            update({ custom: { ...custom, ...patch } })
          }
        }
        const facing = angleFacingYou(ws, m.id, state.person)
        const turnTo = (deg: number): void => {
          const angle = Math.min(MAX_MONITOR_ANGLE, Math.max(0, Math.round(deg)))
          update({ angle: angle === 0 ? undefined : angle })
        }
        const chooseModel =(value: string): void => {
          if (value === CUSTOM) {
            update({ catalogueId: undefined, custom: m.custom ?? (source ? specOf(source) : CUSTOM_MONITOR) })
          } else {
            update({ catalogueId: value })
          }
        }
        return (
          <fieldset key={m.id} className="opening">
            <legend>Monitor {index + 1}</legend>
            <ModelSelect label="Model" value={m.catalogueId ?? CUSTOM} onChange={chooseModel} />
            {source && (
              <p className="hint">
                Figures from <a href={source.source}>{source.brand}</a>, checked {source.checked}.
              </p>
            )}
            {custom && (
              <>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor={`${m.id}-name`}>Monitor name</label>
                    <input id={`${m.id}-name`} type="text" value={custom.label} onChange={(e) => updateCustom({ label: e.currentTarget.value })} />
                  </div>
                  <NumberField label="Diagonal" unit="in" min={10} value={custom.diagonalIn} onChange={(v) => updateCustom({ diagonalIn: v ?? custom.diagonalIn })} />
                </div>
                <div className="field-row">
                  <LengthInput label="Panel width" valueCm={custom.width} units={units} min={1} onChange={(width) => updateCustom({ width })} />
                  <LengthInput label="Panel height" valueCm={custom.panelHeight} units={units} min={1} onChange={(panelHeight) => updateCustom({ panelHeight })} />
                  <LengthInput label="Panel depth" valueCm={custom.depthNoStand} units={units} min={1} onChange={(depthNoStand) => updateCustom({ depthNoStand })} />
                </div>
                <div className="field-row">
                  <NumberField label="Weight without stand" unit="kg" min={0} step={0.1} value={custom.weightNoStand} onChange={(v) => updateCustom({ weightNoStand: v ?? 0 })} />
                  <NumberField label="Typical power" unit="W" min={0} value={custom.typicalWatts} onChange={(v) => updateCustom({ typicalWatts: v ?? 0 })} />
                </div>
              </>
            )}
            <div className="field-row">
              <SelectField
                label="Mount"
                value={m.mount}
                options={[
                  { value: 'stand', label: 'Its own stand' },
                  { value: 'arm', label: 'Monitor arm' },
                ]}
                onChange={(mount) => update({ mount })}
              />
              <SelectField
                label="Orientation"
                value={m.orientation}
                options={[
                  { value: 'landscape', label: 'Landscape' },
                  { value: 'portrait', label: 'Portrait' },
                ]}
                onChange={(orientation) => update({ orientation })}
              />
            </div>
            {facing === null ? (
              ws.monitors.length > 1 && <p className="hint">This one is straight in front of you.</p>
            ) : (
              <div className="field-row field-row-end">
                <NumberField label="Turned towards you" unit="°" min={0} max={MAX_MONITOR_ANGLE} value={m.angle ?? 0} onChange={(v) => turnTo(v ?? 0)} />
                <button type="button" onClick={() => turnTo(facing)}>
                  Face me
                </button>
              </div>
            )}
            <button type="button" className="quiet" onClick={() => dispatch({ type: 'removeMonitor', workstationId: ws.id, id: m.id })}>
              Remove monitor {index + 1}{spec ? ` (${spec.label})` : ''}
            </button>
          </fieldset>
        )
      })}
      <div className="field-row">
        <ModelSelect label="Monitor to add" value={toAdd} onChange={setToAdd} />
      </div>
      <div className="button-row">
        <button type="button" onClick={add} disabled={full}>
          Add monitor
        </button>
      </div>
      {full && <p className="hint">Four monitors is the most one desk takes here.</p>}
    </fieldset>
  )
}
