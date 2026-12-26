import type { CheckResult } from '../domain/checks/types'
import { describeChange, diffLayouts } from '../domain/compare/diff'
import type { Layout } from '../domain/model'
import { exportSpec } from '../domain/spec/exportSpec'
import { checkSummary, formatCheckValue } from './formatCheck'

const STATUS = { fail: 'Fail', warn: 'Warning', pass: 'Pass' } as const

function changesSince(aiRoom: Layout | null, layout: Layout): string[] {
  if (aiRoom === null) {
    return []
  }
  const changes = diffLayouts(aiRoom, layout).map((c) => `- ${describeChange(c, 'cm')}`)
  if (changes.length === 0) {
    return ["I haven't changed anything since your version.", '']
  }
  return ['What I changed since your version (left, right, front and back as on the plan, seen from above). Keep these unless I ask otherwise:', ...changes, '']
}

/** The room, what changed since `aiRoom` and the check results, as text to paste into a chat with an AI. */
export function aiBrief(layout: Layout, checks: CheckResult[], origin: string, aiRoom: Layout | null = null): string {
  const open = checks.filter((c) => c.status !== 'pass')
  const lines = open.map((c) => {
    const value = formatCheckValue(c, 'cm')
    return `- ${STATUS[c.status]}: ${c.title}${value === null ? '' : ` (${value})`}. ${c.message} Limit: ${c.threshold}`
  })
  return [
    `This is a room plan from Desk Planner (${origin}), as a room spec in centimetres.`,
    `The spec format is described at ${origin}/llms.txt.`,
    `To send back a changed room, give me a link. If you can run code, compress the spec JSON for a short link: ${origin}/#z= then raw DEFLATE in URL-safe base64 (see llms.txt).`,
    `Otherwise give ${origin}/#r= followed by the spec JSON, URL-encoded.`,
    'If the link is very long, also give the whole spec as one JSON code block, which I can paste into "Use with AI" in the app.',
    'Desk details the spec has no field for (leg style, monitor spacing, computer names) go back to their defaults.',
    '',
    ...changesSince(aiRoom, layout),
    '```json',
    JSON.stringify(exportSpec(layout), null, 2),
    '```',
    '',
    `Checks: ${checkSummary(checks)}.`,
    ...(open.length === 0 ? ['Every check passes.'] : lines),
  ].join('\n')
}
