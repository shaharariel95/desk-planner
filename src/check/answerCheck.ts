import { runChecks } from '../domain/checks/runChecks'
import { describeLayout } from '../domain/describe'
import { resolveScene } from '../domain/scene/resolveScene'
import { exportSpec } from '../domain/spec/exportSpec'
import { openRoomHash, readPastedRoom, zippedRoomLinkHash, type RoomLinkResult } from '../state/roomLink'
import { checkSummary, openCheckLine } from '../ui/formatCheck'

const MAX_LENGTH = 100_000
export const EXAMPLE = 'name:Bedroom_office;room:400x340;door:front@20,swing=out;bed:left@start;wardrobe:back@start;desk:right@20,monitors=27'

const HEADERS = {
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
}

function howTo(origin: string): string {
  return [
    'This address checks a Desk Planner room and answers in plain text, for AI assistants that have no browser.',
    `Example: ${origin}/check?c=${EXAMPLE}`,
    'It takes ?c= (short text), ?r= (URL-encoded JSON) or ?z= (compressed JSON), the same as the links, or a room in the body of a POST.',
    `How to write a room: ${origin}/llms.txt`,
  ].join('\n')
}

async function report(origin: string, hash: string | null, room: RoomLinkResult): Promise<string> {
  if (!room.ok) {
    return `This room does not open yet. ${room.reason}\n\nFix that and check it again. How to write a room: ${origin}/llms.txt`
  }
  const { layout, person, power } = room.state
  const scene = resolveScene(layout, person)
  const checks = runChecks(scene, power, { walkways: false })
  const open = checks.filter((c) => c.status !== 'pass')
  const link = `${origin}/${hash?.startsWith('#c=') ? hash : await zippedRoomLinkHash(exportSpec(layout))}`
  return [
    'This room opens in Desk Planner.',
    '',
    `Link to give the person: ${link}`,
    '',
    ...(room.ignored.length === 0 ? [] : ['Parts that had no effect:', ...room.ignored.map((i) => `- ${i}`), '']),
    `Checks: ${checkSummary(checks)}.`,
    ...open.map((c) => `${openCheckLine(c)}. Ids: ${c.involves.join(', ')}`),
    'Walking routes are not checked here; the app checks them when the person opens the link. Leave 75 cm between things on the way from each door.',
    '',
    'The room in words:',
    ...describeLayout(scene, [], 'cm').map((line) => `- ${line}`),
  ].join('\n')
}

/** Checks one room before any request comes in: the first check takes about 30 ms, and later ones 2 to 10. */
export async function warmUp(): Promise<void> {
  const hash = `#c=${EXAMPLE}`
  await report('', hash, await openRoomHash(hash))
}

/** Answers `/check`: a room in the address or the body gets back its problems, or a link and its checks. */
export async function answerCheck(request: Request): Promise<Response> {
  const { origin, search } = new URL(request.url)
  const say = (text: string): Response => new Response(`${text}\n`, { headers: HEADERS })
  if (request.method === 'POST') {
    const body = await request.text()
    return say(body.length > MAX_LENGTH ? 'This room is too long to check here.' : await report(origin, null, await readPastedRoom(body)))
  }
  // Read by hand: URLSearchParams would turn the + between list values into a space.
  const [, form, value] = /[?&]([crz])=([^&]+)/.exec(search) ?? []
  if (!form || !value) {
    return say(howTo(origin))
  }
  const hash = `#${form}=${value}`
  return say(await report(origin, hash, await openRoomHash(hash)))
}
