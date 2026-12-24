import type { CheckResult } from '../domain/checks/types'
import type { Layout } from '../domain/model'
import { exportSpec } from '../domain/spec/exportSpec'
import { checkSummary, formatCheckValue } from './formatCheck'

const STATUS = { fail: 'Fail', warn: 'Warning', pass: 'Pass' } as const

/** The room and its check results as text to paste into a chat with an AI, which can answer with a room link. */
export function aiBrief(layout: Layout, checks: CheckResult[], origin: string): string {
  const open = checks.filter((c) => c.status !== 'pass')
  const lines = open.map((c) => {
    const value = formatCheckValue(c, 'cm')
    return `- ${STATUS[c.status]}: ${c.title}${value === null ? '' : ` (${value})`}. ${c.message} Limit: ${c.threshold}`
  })
  return [
    `This is a room plan from Desk Planner (${origin}), as a room spec in centimetres.`,
    `The spec format is described at ${origin}/llms.txt.`,
    'To send back a changed room, give the whole changed spec as one JSON code block: I paste it into "Use with AI" in the app.',
    `For a small room you can also give a link, ${origin}/#r= followed by the spec JSON, URL-encoded.`,
    'Desk details the spec has no field for (leg style, monitor spacing, computer names) go back to their defaults.',
    '',
    '```json',
    JSON.stringify(exportSpec(layout), null, 2),
    '```',
    '',
    `Checks: ${checkSummary(checks)}.`,
    ...(open.length === 0 ? ['Every check passes.'] : lines),
  ].join('\n')
}
