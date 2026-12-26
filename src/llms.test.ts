import { describe, expect, it } from 'vitest'
import furniture from '../llms/furniture.txt?raw'
import json from '../llms/json.txt?raw'
import main from '../llms.txt?raw'
import { FURNITURE_LIBRARY } from './data/furniture'
import { MONITORS } from './data/monitors'
import { FEATURE_DEFAULTS, OPENING_DEFAULTS } from './data/wallThings'
import { runChecks } from './domain/checks/runChecks'
import * as T from './domain/checks/thresholds'
import { COLOUR_NAMES } from './domain/colour'
import { resolveScene } from './domain/scene/resolveScene'
import { MAX_ITEMS, MAX_LENGTH_CM } from './domain/schema'
import { ENTRY_CODES, FIELD_CODES } from './domain/spec/shortCodes'
import { MAX_CORNERS } from './domain/walls'
import { IMPROVE } from './check/answerCheck'
import { openCheckLine } from './ui/formatCheck'
import { openRoomHash } from './state/roomLink'

const template = [main, furniture, json].join('\n')
const links = [...template.matchAll(/%VITE_SITE_URL%\/(#c=[a-z][^\s)`]+)/g)].map((m) => m[1]!)

describe('the guides for AI assistants', () => {
  it('keep the main page short, with what a normal room needs', () => {
    expect(main.length).toBeLessThan(10_000)
    const codes = Object.values(ENTRY_CODES)
    expect(FURNITURE_LIBRARY.map((t) => t.kind).filter((k) => !codes.includes(k) && !main.includes(`\`${k}\``))).toEqual([])
    expect(main).toContain(`Leave ${T.WALKWAY_PASS} cm to walk, ${T.CHAIR_PULLOUT_PASS} cm in front of a desk and ${T.FRONT_CLEARANCE.wardrobe} cm in front of a wardrobe.`)
  })

  it('say where to send problems with the site', () => {
    expect(main).toContain(IMPROVE)
  })

  it('lists every furniture kind with its size', () => {
    for (const t of FURNITURE_LIBRARY) {
      expect(template).toContain(`\`${t.kind}\` ${t.w}×${t.d}×${t.h}`)
    }
  })

  it('names every colour and every catalogue monitor', () => {
    const colours = /`color` takes ([^]*?), or a hex code/.exec(template)?.[1]
    expect(colours?.split(', ').sort()).toEqual(Object.keys(COLOUR_NAMES).sort())
    for (const m of MONITORS) {
      expect(template).toContain(`\`${m.id}\``)
    }
  })

  it('lists every short code', () => {
    const codes = [...Object.entries(ENTRY_CODES), ...Object.entries(FIELD_CODES)]
    expect(codes.filter(([code, word]) => !template.includes(`\`${code}\` ${word}`))).toEqual([])
  })

  it('gives the real default of every door, window and wall thing', () => {
    const { door, window, opening, patio } = OPENING_DEFAULTS
    const { socket, radiator, pipe } = FEATURE_DEFAULTS
    const lines = [
      `width: ${door.width}, height: ${door.height}, hinge: "${door.hinge}", swing: "${door.swing}"`,
      `width: ${window.width}, height: ${window.height}, sill: ${window.sill}`,
      `width: ${opening.width}, height: ${opening.height} }`,
      `width: ${patio.width}, height: ${patio.height}, opens: "${patio.opens}"`,
      `\`socket\` ${socket.width}×${socket.height} at ${socket.z}`,
      `\`switch\` ${FEATURE_DEFAULTS.switch.width}×${FEATURE_DEFAULTS.switch.height} at ${FEATURE_DEFAULTS.switch.z}`,
      `\`radiator\` ${radiator.width}×${radiator.height} at ${radiator.z}`,
      `\`pipe\` ${pipe.width} wide`,
    ]
    expect(lines.filter((l) => !template.includes(l))).toEqual([])
  })

  it('gives the limits the checks really use', () => {
    const { chipboard, plywood } = T.SAG_LIMITS
    const lines = [
      `opens to ${T.DOOR_ANGLE_PASS}° (warning from ${T.DOOR_ANGLE_WARN}°)`,
      `through an open door: ${T.PASSAGE_PASS} cm (warning from ${T.PASSAGE_WARN})`,
      `chair: ${T.WALKWAY_PASS} cm at the narrowest point (warning from ${T.WALKWAY_WARN})`,
      `at ${T.BLOCKING_HEIGHT} cm or higher`,
      `up to ${T.CHAIR_TUCK} cm under a table`,
      `in front of the desk to pull the chair out: ${T.CHAIR_PULLOUT_PASS} cm (warning from ${T.CHAIR_PULLOUT_WARN})`,
      `in front of a wardrobe: ${T.FRONT_CLEARANCE.wardrobe} cm; in front of a drawer unit: ${T.FRONT_CLEARANCE['drawer-unit']} cm`,
      `Furniture stays ${T.RADIATOR_CLEARANCE} cm from a radiator`,
      `within ${T.WINDOW_ZONE} cm of a window`,
      `under the desk for legs: ${T.LEGROOM_PASS} cm wide (warning from ${T.LEGROOM_WARN})`,
      `at least ${T.KNEE_CLEARANCE} cm from the floor`,
      `eyes to screen: ${T.VIEWING_MIN} to ${T.VIEWING_MAX} cm, or ${T.VIEWING_MIN_LARGE} to ${T.VIEWING_MAX_LARGE} for ${T.LARGE_SCREEN_IN} inches and up`,
      `up to ${T.SCREEN_TOP_BELOW_EYE_MAX} cm below it`,
      `over ${chipboard.span} cm wide between its legs carries up to ${chipboard.kg} kg, a plywood one over ${plywood.span} cm carries ${plywood.kg} kg, and a steel-frame one ${T.SAG_LIMITS['steel-frame'].kg} kg`,
      `${T.POWER_WARN * 100}% of the circuit`,
      `within ${T.LEAD_CM} cm of the desk`,
      `${MAX_ITEMS} items`,
      `${MAX_LENGTH_CM / 100} m`,
      `up to ${MAX_CORNERS} of them`,
    ]
    expect(lines.filter((l) => !template.includes(l))).toEqual([])
  })

  it('has short links that open, ignore nothing and pass every check', async () => {
    expect(links.length).toBeGreaterThanOrEqual(2)
    for (const link of links) {
      const r = await openRoomHash(link)
      expect(r.ok ? r.ignored : r.reason, link).toEqual([])
      if (r.ok) {
        const checks = runChecks(resolveScene(r.state.layout, r.state.person), r.state.power)
        expect(checks.filter((c) => c.status !== 'pass').map(openCheckLine), link).toEqual([])
      }
    }
  })

  it('has a check address for the first short link', () => {
    expect(template).toContain(`%VITE_SITE_URL%/c/${links[0]!.slice(3)}`)
  })
})
