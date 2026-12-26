import { describe, expect, it } from 'vitest'
import type { CheckResult } from '../domain/checks/types'
import { expandSpec } from '../domain/spec/expandSpec'
import { aiBrief } from './aiBrief'

const fail: CheckResult = {
  id: 'door',
  title: 'Door on the front wall: clear passage',
  status: 'fail',
  value: 3,
  unit: 'cm',
  threshold: 'pass from 80 cm, warn from 60 cm',
  message: '3 cm clear to walk through.',
  involves: [],
}
const pass: CheckResult = { ...fail, id: 'ok', title: 'Walkway', status: 'pass' }

function layout() {
  const r = expandSpec({ name: 'Study', room: { width: 300, depth: 280 }, items: [{ id: 'bed', kind: 'bed-single', wall: 'left' }] })
  if (!r.ok) {
    throw new Error(r.error)
  }
  return r.layout
}

describe('the brief copied for an AI', () => {
  const text = aiBrief(layout(), [fail, pass], 'https://desk.example')

  it('says how to send a room back and where the format is described', () => {
    const lines = text.split('\n')
    const link = lines.findIndex((l) => l.includes('https://desk.example/#z='))
    expect(lines.findIndex((l) => l.includes('https://desk.example/#c=room:400x340;'))).toBeLessThan(link)
    expect(text).toContain('https://desk.example/check?c=')
    expect(link).toBeGreaterThan(-1)
    expect(lines[link + 1]).toContain('https://desk.example/#r=')
    expect(lines.findIndex((l) => l.includes('"Use with AI"'))).toBeGreaterThan(link + 1)
    expect(text).toContain('https://desk.example/llms.txt')
  })

  it('carries the room as a spec that expands again', () => {
    const json = text.slice(text.indexOf('```json') + 7, text.indexOf('```', text.indexOf('```json') + 7))
    const again = expandSpec(JSON.parse(json))
    expect(again.ok && again.layout.items.map((i) => i.id)).toEqual(['bed'])
  })

  it('lists only the checks that do not pass, with value and limit, in centimetres', () => {
    expect(text).toContain('1 failing, 0 warnings, 1 passing')
    expect(text).toContain('- Fail: Door on the front wall: clear passage (3 cm). 3 cm clear to walk through. Limit: pass from 80 cm, warn from 60 cm')
    expect(text).not.toContain('Walkway')
  })

  it('says so when every check passes', () => {
    expect(aiBrief(layout(), [pass], 'https://desk.example')).toContain('Every check passes.')
  })
})
