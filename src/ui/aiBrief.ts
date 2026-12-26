import type { CheckResult } from '../domain/checks/types'
import { describeChange, diffLayouts } from '../domain/compare/diff'
import type { Layout } from '../domain/model'
import { exportSpec } from '../domain/spec/exportSpec'
import { checkSummary, openCheckLine } from './formatCheck'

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
  return [
    `This is a room plan from Desk Planner (${origin}), as a room spec in centimetres.`,
    `Its fields are described at ${origin}/llms/furniture.txt, and how to write a room at ${origin}/llms.txt.`,
    `To send back a changed room, give me a link I can tap, with the room as short text after ${origin}/#c= such as ${origin}/#c=room:400x340/door:front@20,swing=out/bed:left@start/desk:right@20,monitors=27`,
    `If you can open web addresses, check it first: ${origin}/c/ with the same text answers with its problems and check results.`,
    `If you can run code, ${origin}/#z= then the spec JSON as raw DEFLATE in URL-safe base64 also works (see ${origin}/llms/json.txt).`,
    `So does ${origin}/#r= followed by the spec JSON, URL-encoded.`,
    'If the link is very long, also give the whole room in one code block, which I can paste into "Use with AI" in the app.',
    'Desk details the spec has no field for (leg style, monitor spacing, computer names) go back to their defaults.',
    '',
    ...changesSince(aiRoom, layout),
    '```json',
    JSON.stringify(exportSpec(layout), null, 2),
    '```',
    '',
    `Checks: ${checkSummary(checks)}.`,
    ...(open.length === 0 ? ['Every check passes.'] : open.map(openCheckLine)),
  ].join('\n')
}
