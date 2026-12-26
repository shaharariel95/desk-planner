import { runChecks } from '../domain/checks/runChecks'
import { CHAIR_PULLOUT_PASS, WALKWAY_PASS } from '../domain/checks/thresholds'
import { walkwayWork, waysIn } from '../domain/checks/walkway'
import { describeLayout } from '../domain/describe'
import type { Layout, Opening } from '../domain/model'
import { resolveScene } from '../domain/scene/resolveScene'
import type { Scene } from '../domain/scene/types'
import { tidyCompact } from '../domain/spec/compactSpec'
import { exportSpec } from '../domain/spec/exportSpec'
import { SPEC_KINDS } from '../domain/spec/roomSpec'
import { ENTRY_CODES, FIELD_CODES } from '../domain/spec/shortCodes'
import { MAP_SYMBOLS, textMap } from '../domain/textMap'
import { decodeShortText, openRoomHash, readPastedRoom, zippedRoomLinkHash, type RoomLinkResult } from '../state/roomLink'
import { checkSummary, openCheckLine } from '../ui/formatCheck'

const MAX_LENGTH = 100_000
/** The most `walkwayWork` done here: about 5 ms, inside the 10 ms of CPU Cloudflare's free plan gives a request. */
const MAX_WALKWAY_WORK = 500_000
/** Asks for problems with the site through the person, who decides whether to post anything. */
export const IMPROVE =
  "This site is built for AI assistants as well as people. If something here is missing, wrong or hard to use, tell the person you're helping. If they'd like, you can draft an issue for them to post at https://github.com/shaharariel95/desk-planner/issues."
export const EXAMPLE = 'name:Bedroom_office/room:400x340/door:front@20,swing=out/bed:left@start/wardrobe:back@start/desk:right@20,monitors=27'
/** The same kind of room in codes. */
export const SHORT_EXAMPLE = 'r:400x340/d:f20,sw=out/bd:ls,id=bed/ns:b=bed,s=r/wa:bs/dk:r20,w=160,m=27+27~a25,mt=plywood'

const HEADERS = {
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
}

/** Everything needed to write a room, short enough to come through a page reader that summarises. */
function howTo(origin: string): string {
  return [
    'NO ROOM RECEIVED. This is the guide to writing a room, not a result.',
    'If you did send a room, your tool dropped it or found the address too long. Nothing was checked.',
    '',
    'HOW TO WRITE A ROOM',
    'An example, which is not your room:',
    `To check it:        ${origin}/c/${EXAMPLE}`,
    `To give the person: ${origin}/#c=${EXAMPLE}`,
    '',
    'The text after /c/ and after #c= is the room. Copy its form exactly:',
    '- Entries are separated by / and each is kind:place,field=value,field=value. No spaces: write _ instead.',
    '- room:WIDTHxDEPTH comes first, after an optional name:. All sizes are in cm.',
    '- place is wall@distance. Walls: back, right, front, left. Distance is cm from the wall\'s start to the near edge, or start, center, end.',
    '  Walls run clockwise from above: back left to right, right back to front, front right to left, left front to back.',
    '- A loose item takes its centre instead, from the back left corner: sofa:200x150,rotation=180. Rotation 0 faces the front wall, 90 the left.',
    '- Next to something: nightstand:beside=bed,side=left. On the wall over it: picture:above=bed. Under a window: desk:under=window.',
    '- Sizes on anything: width, depth, height (or w, d, h). Also color=navy, label=Name, id=name.',
    '- door:front@20,hinge=end,swing=out   window:back@center,width=120,sill=90   also doorway, patio, socket, switch, radiator, pipe',
    '- desk:right@20,width=160,depth=80,monitors=27+27~angle35,computers=tower+laptop,standing=66-125,material=plywood',
    '- room:400x300,floor=oak,walls=cream sets the colours of the room.',
    `- Furniture kinds: ${SPEC_KINDS.join(', ')}.`,
    '',
    `Leave ${WALKWAY_PASS} cm to walk and ${CHAIR_PULLOUT_PASS} cm in front of a desk, and keep the sweep of a door that opens inwards clear.`,
    'The answer starts with what was read. If something you sent is missing there, your tool changed the address.',
    '',
    'IF YOUR TOOL REFUSES LONG ADDRESSES',
    'Leave out name, colours and labels while checking (they change no check), then add them to the link. If it is still too long, use codes:',
    `${origin}/c/${SHORT_EXAMPLE}`,
    '- Walls and distances: b20 is back@20, and bs, bc, be are back@start, @center, @end. The same with r (right), f (front), l (left).',
    `- Entries: ${Object.entries(ENTRY_CODES).map(([code, word]) => `${code}=${word}`).join(' ')}`,
    `- Fields: ${Object.entries(FIELD_CODES).map(([code, word]) => `${code}=${word}`).join(' ')}, and ~a35 is ~angle35`,
    'Codes work in the link too, and you can mix them with full words.',
    '',
    `Every kind, field, default and limit: ${origin}/llms/furniture.txt`,
    '',
    IMPROVE,
  ].join('\n')
}

function count(n: number, one: string, many = `${one}s`): string[] {
  return n === 0 ? [] : [`${n} ${n === 1 ? one : many}`]
}

/** What the room holds, counted, so whoever sent it can tell when part of it went missing on the way. */
function contents({ openings, wallFeatures, items, workstations }: Layout): string[] {
  const openingsOf = (kind: Opening['kind']): number => openings.filter((o) => o.kind === kind).length
  return [
    ...count(openingsOf('door'), 'door'),
    ...count(openingsOf('window'), 'window'),
    ...count(openingsOf('opening'), 'doorway'),
    ...count(openingsOf('patio'), 'patio door'),
    ...count(wallFeatures.length, 'socket, switch, radiator or pipe', 'sockets, switches, radiators or pipes'),
    ...count(items.length, 'item'),
    ...count(workstations.length, 'desk'),
  ]
}

const EMPTY = [
  'This room opens in Desk Planner, but it is EMPTY.',
  'Read: 1 room and nothing else. If you sent doors, furniture or a desk, your tool cut the address short, often at a ";". Separate entries with "/" and check again.',
]

interface Sent {
  text: string
  /** The kinds that arrived, when a tool has probably dropped others on the way. */
  damaged: string[] | null
}

/**
 * Reads short text whose `;` a tool may have turned into `&`. Such tools often drop every entry without a `=`,
 * so when none of those arrived there is no telling what is missing.
 */
function shortTextFrom(rest: string): Sent {
  const parts = rest.split(/&(?:amp;)?(?=[\w-]+(?::|%3A))/i).map((p) => p.replace(/&.*/, ''))
  const text = parts.map((p) => p.replace(/=$/, '')).join('%0A')
  const damaged = parts.length > 1 && parts.slice(1).every((p) => /(?:=|%3D)./i.test(p))
  return { text, damaged: damaged ? parts.map((p) => p.split(/:|%3A/i)[0]!) : null }
}

function notChecked(origin: string, arrived: string[]): string {
  return [
    'NOT CHECKED: entries are probably missing from this room.',
    `What arrived: ${arrived.join(', ')}.`,
    'Your tool changed the ";" between entries into "&", and tools that do that usually drop every entry without a "=", such as bed:left@start.',
    `Send the whole room again with "/" between entries: ${origin}/c/room:WIDTHxDEPTH/... How to write a room: ${origin}/check`,
  ].join('\n')
}

function routesLine(scene: Scene, checked: boolean): string {
  const ways = waysIn(scene)
  if (ways === 0) {
    return 'Walking routes are NOT checked, because the room has no door.'
  }
  if (!checked) {
    return `Walking routes are NOT checked, because this room is too big to check them here. The app checks them when the person opens the link, so ask what it says. Leave ${WALKWAY_PASS} cm to walk.`
  }
  return `Walking routes from ${ways === 1 ? 'the door' : 'every way in'} are checked too.`
}

function mapLines(scene: Scene): string[] {
  return [
    `The room from above, back wall at the top. A rough map: go by the checks for distances. Rugs and things on the walls aren't shown.`,
    `${MAP_SYMBOLS}.`,
    ...textMap(scene),
  ]
}

async function report(origin: string, hash: string | null, room: RoomLinkResult): Promise<string> {
  if (!room.ok) {
    return `This room does not open yet. ${room.reason}\n\nFix that and check it again. How to write a room: ${origin}/check. Every kind, field and limit: ${origin}/llms/furniture.txt`
  }
  const { layout, person, power } = room.state
  const scene = resolveScene(layout, person)
  const walkways = walkwayWork(scene) <= MAX_WALKWAY_WORK
  const checks = runChecks(scene, power, { walkways })
  const open = checks.filter((c) => c.status !== 'pass')
  const link = `${origin}/${hash?.startsWith('#c=') ? `#c=${tidyCompact(decodeShortText(hash.slice(3)))}` : await zippedRoomLinkHash(exportSpec(layout))}`
  const read = contents(layout)
  return [
    ...(read.length === 0 ? EMPTY : ['This room opens in Desk Planner.', `Read: 1 room, ${read.join(', ')}.`]),
    '',
    `Link to give the person: ${link}`,
    '',
    ...(room.ignored.length === 0 ? [] : ['Parts that had no effect:', ...room.ignored.map((i) => `- ${i}`), '']),
    ...(room.assumed.length === 0 ? [] : ['Not given, so defaults were used. Ask the person about any that matter:', ...room.assumed.map((a) => `- ${a}`), '']),
    `Checks: ${checkSummary(checks)}.`,
    ...open.map((c) => `${openCheckLine(c)}. Ids: ${c.involves.join(', ')}`),
    routesLine(scene, walkways),
    '',
    'The room in words:',
    ...describeLayout(scene, [], 'cm').map((line) => `- ${line}`),
    ...(read.length === 0 ? [] : ['', ...mapLines(scene)]),
  ].join('\n')
}

/** Checks one room before any request comes in: the first check takes about 30 ms, and later ones 2 to 10. */
export async function warmUp(): Promise<void> {
  const hash = `#c=${EXAMPLE}`
  await report('', hash, await openRoomHash(hash))
}

/** The site's own built files, as Cloudflare Pages hands them to a function. */
export interface Assets {
  fetch: (url: string) => Promise<Response>
}

/** The commit this site was built from, which the build writes to `version.txt`. */
async function versionLines(origin: string, assets: Assets | undefined): Promise<string[]> {
  try {
    const commit = (await (await assets?.fetch(`${origin}/version.txt`))?.text())?.trim() ?? ''
    return /^[0-9a-f]{40}$/.test(commit) ? ['', `Version: ${commit.slice(0, 7)}`] : []
  } catch {
    return []
  }
}

/** Answers `/check` and `/c/`: a room in the address or the body gets back its problems, or a link and its checks. */
export async function answerCheck(request: Request, assets?: Assets): Promise<Response> {
  const { origin, pathname, search } = new URL(request.url)
  const say = (text: string): Response => new Response(`${text}\n`, { headers: HEADERS })
  if (request.method === 'POST') {
    const body = await request.text()
    return say(body.length > MAX_LENGTH ? 'This room is too long to check here.' : await report(origin, null, await readPastedRoom(body)))
  }
  // Read by hand: URLSearchParams would turn the + between list values into a space.
  const [, form, encoded] = /[?&]([rz])(?:=|%3D)([^&]+)/i.exec(search) ?? []
  if (form && encoded) {
    const hash = `#${form.toLowerCase()}=${encoded}`
    return say(await report(origin, hash, await openRoomHash(hash)))
  }
  const short = /^\/c\/(.+)/.exec(pathname)?.[1] ?? /[?&]c(?:=|%3D)(.+)/i.exec(search)?.[1]
  if (!short) {
    return say([howTo(origin), ...(await versionLines(origin, assets))].join('\n'))
  }
  const { text, damaged } = shortTextFrom(short)
  if (damaged) {
    return say(notChecked(origin, damaged))
  }
  const hash = `#c=${text}`
  return say(await report(origin, hash, await openRoomHash(hash)))
}
