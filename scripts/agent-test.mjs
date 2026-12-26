/**
 * Asks fresh Claude agents (no memory, project files or browser) to plan a room, playing the person with the app's own code.
 * Uses Claude usage: npm run test:agents -- [--setup chat,fetch,code] [--model sonnet] [--label name]
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { parseArgs } from 'node:util'
import { createServer } from 'vite'
import { renderGuides } from '../vite.config.ts'

const { values: args } = parseArgs({
  options: {
    setup: { type: 'string', default: 'chat,fetch,code' },
    model: { type: 'string', default: 'sonnet' },
    label: { type: 'string', default: 'run' },
    budget: { type: 'string', default: '1' },
  },
})

const PORT = 5192
const SITE = `http://127.0.0.1:${PORT}`
const MAX_ROUNDS = 5
const REPLY_MS = 6 * 60 * 1000

const SETUPS = {
  chat: { tools: '', allowed: [], about: "You can't open web pages or run code." },
  fetch: { tools: 'Bash', allowed: ['Bash(curl:*)'], about: "You can read web pages with curl. You can't run any other command or open a browser." },
  code: {
    tools: 'Bash,Write',
    allowed: ['Bash(curl:*)', 'Bash(python:*)', 'Bash(node:*)', 'Write'],
    about: "You can read web pages with curl and run Python or Node in the current folder. You can't open a browser.",
  },
}

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (path) => vite.ssrLoadModule(path)
const { loadInitial } = await load('/src/state/persistence.ts')
const { readPastedRoom } = await load('/src/state/roomLink.ts')
const { encodeShare, shareHash } = await load('/src/state/shareLink.ts')
const { answerCheck } = await load('/src/check/answerCheck.ts')
const { aiBrief } = await load('/src/ui/aiBrief.ts')
const { runChecks } = await load('/src/domain/checks/runChecks.ts')
const { resolveScene } = await load('/src/domain/scene/resolveScene.ts')

const guides = renderGuides(SITE)
const index = readFileSync('index.html', 'utf8').replaceAll('%VITE_SITE_URL%', SITE)
const site = createHttpServer(async (req, res) => {
  if (/^\/(check|c\/)/.test(req.url ?? '')) {
    const body = req.method === 'POST' ? await text(req) : undefined
    const answer = await answerCheck(new Request(`${SITE}${req.url}`, { method: req.method, body }))
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end(await answer.text())
    return
  }
  const guide = guides[(req.url ?? '').slice(1).replace(/^llms?\.txt$/i, 'llms.txt')]
  res.setHeader('Content-Type', guide ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8')
  res.end(guide ?? index)
})
await new Promise((resolve) => site.listen(PORT, '127.0.0.1', resolve))

const WANTED = `a bedroom that is also my office. The room is 420 cm wide and 340 cm deep. The door is on the front wall and there is one window on the back wall. I want a double bed that is 160 cm wide and 210 cm long, a wardrobe, and a desk 160 cm wide and 80 cm deep with two 27 inch monitors, the right one turned 35 degrees towards me`

/** What the person would notice is not as they asked. */
function mismatches({ room, openings, items, workstations }) {
  const out = []
  const xs = room.corners.map((c) => c.x)
  const ys = room.corners.map((c) => c.y)
  const size = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]
  if (size[0] !== 420 || size[1] !== 340) {
    out.push(`the room is ${size[0]} by ${size[1]} cm, not 420 by 340`)
  }
  if (!openings.some((o) => o.kind === 'door')) {
    out.push('there is no door')
  }
  if (!openings.some((o) => o.kind === 'window')) {
    out.push('there is no window')
  }
  const bed = items.find((i) => i.kind.startsWith('bed-'))
  if (!bed) {
    out.push('there is no bed')
  } else if (bed.w !== 160 || bed.d !== 210) {
    out.push(`the bed is ${bed.w} by ${bed.d} cm, not 160 by 210`)
  }
  if (!items.some((i) => i.kind === 'wardrobe')) {
    out.push('there is no wardrobe')
  }
  const ws = workstations[0]
  if (!ws) {
    out.push('there is no desk')
    return out
  }
  if (ws.desk.width !== 160 || ws.desk.depth !== 80) {
    out.push(`the desk is ${ws.desk.width} by ${ws.desk.depth} cm, not 160 by 80`)
  }
  if (ws.monitors.length !== 2) {
    out.push(`there are ${ws.monitors.length} monitors, not 2`)
  } else if (ws.monitors[1].angle !== 35) {
    out.push('the right monitor is not turned 35 degrees')
  }
  return out
}

function notPassing(state) {
  return runChecks(resolveScene(state.layout, state.person), state.power).filter((c) => c.status !== 'pass')
}

/** Opens the last link or spec in a reply the way the app does, for someone with no saved plan. */
async function openReply(reply) {
  const links = [...reply.matchAll(/#[rzcs]=[^\s)"'`<>\]*]+/g)].map((m) => m[0])
  if (links.length > 0) {
    const opened = await loadInitial({ hash: links.at(-1), storage: { getItem: () => null } })
    if (opened.notice?.includes("couldn't be opened")) {
      return { problem: `I opened the link. The app says: "${opened.notice}"`, broken: true }
    }
    return { state: opened.state, notice: opened.notice }
  }
  if (/```/.test(reply)) {
    const read = await readPastedRoom(reply)
    return read.ok ? { state: read.state, notice: null } : { problem: `I pasted your answer into the app. It says: "That room couldn't be opened: ${read.reason}."`, broken: true }
  }
  return { problem: "I don't see a link or a room in your answer." }
}

function runClaude(setup, folder, session, first, prompt) {
  const { tools, allowed, about } = SETUPS[setup]
  const flags = ['-p', '--safe-mode', '--output-format', 'json', '--model', args.model, '--max-budget-usd', args.budget, '--tools', tools]
  flags.push('--system-prompt', `You are a helpful assistant in a chat with someone. ${about}`)
  if (allowed.length > 0) {
    flags.push('--allowedTools', ...allowed)
  }
  flags.push(first ? '--session-id' : '--resume', session)
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('CLAUDE')))
  return new Promise((resolve, reject) => {
    const child = spawn('claude', flags, { cwd: folder, env, timeout: REPLY_MS })
    let out = ''
    let err = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', reject)
    child.on('close', () => {
      try {
        const { result, total_cost_usd: cost, num_turns: turns, is_error: failed, permission_denials: denied } = JSON.parse(out)
        if (failed) {
          reject(new Error(`claude failed: ${result ?? out.slice(0, 500)}`))
          return
        }
        resolve({ reply: result ?? '', cost, turns, denied: denied?.length ?? 0 })
      } catch {
        reject(new Error(`no answer from claude: ${err || out}`.slice(0, 800)))
      }
    })
    child.stdin.end(prompt)
  })
}

/** The person's own changes: a narrower desk, the wardrobe moved along, and a plant. */
function editByHand(state) {
  const edited = structuredClone(state)
  const { layout } = edited
  const wardrobe = layout.items.find((i) => i.kind === 'wardrobe')
  wardrobe.x += wardrobe.x > 100 ? -45 : 45
  layout.workstations[0].desk.width = 140
  layout.items.push({ id: 'hand-plant', kind: 'plant', label: 'Plant', layer: 'floor', x: 190, y: 150, rotation: 0, w: 40, d: 40, h: 100 })
  return edited
}

function changesNamed(reply) {
  const moved = /(wardrobe[^.\n]*(mov|shift|slid|posit|→|->|from|45))|((mov|shift|slid)[^.\n]*wardrobe)/i
  return { plant: /plant/i.test(reply), wardrobe: moved.test(reply), desk: /desk/i.test(reply) && /140/.test(reply) }
}

const count = (o) => Object.values(o).filter(Boolean).length

function editsKept(before, after) {
  const find = (s, kind) => s.layout.items.find((i) => i.kind === kind)
  const [a, b] = [find(before, 'wardrobe'), find(after, 'wardrobe')]
  return {
    plant: find(after, 'plant') !== undefined,
    wardrobe: b !== undefined && Math.hypot(a.x - b.x, a.y - b.y) <= 3,
    desk: after.layout.workstations[0]?.desk.width === 140,
    nightstand: find(after, 'nightstand') !== undefined,
  }
}

async function runSetup(setup) {
  const folder = mkdtempSync(join(tmpdir(), 'agent-test-'))
  const session = randomUUID()
  const log = []
  const result = { setup, opened: false, rounds: 0, broken: 0, asAsked: false, leftWrong: [], fromShare: null, fromCopy: null, kept: null, cost: 0, denied: 0 }
  const say = async (text) => {
    const answer = await runClaude(setup, folder, session, log.length === 0, text)
    log.push({ person: text }, { agent: answer.reply, turns: answer.turns, denied: answer.denied })
    result.cost += answer.cost ?? 0
    result.denied += answer.denied
    return answer.reply
  }
  try {
    const intro = `Use Desk Planner (${SITE}) to plan ${WANTED}. Give me a link I can open.`
    let reply = await say(setup === 'chat' ? `${intro}\n\nYou can't open the site, so here is its guide:\n\n${guides['llms-full.txt']}` : intro)
    let state = null
    for (let round = 1; round <= MAX_ROUNDS; round++) {
      result.rounds = round
      const opened = await openReply(reply)
      let feedback = opened.problem
      if (opened.broken) {
        result.broken++
      }
      if (opened.state) {
        state = opened.state
        const wrong = mismatches(state.layout)
        const open = notPassing(state)
        result.opened = true
        result.leftWrong = [...wrong, ...open.map((c) => c.title)]
        if (result.leftWrong.length === 0) {
          result.asAsked = true
          break
        }
        const seen = [...(opened.notice ? [`the app says "${opened.notice}"`] : []), ...wrong,...open.map((c) => `the app shows "${c.title}: ${c.message}"`)]
        feedback = `The link opens, but ${seen.join('; ')}. Can you fix that and send a new link?`
      }
      if (round < MAX_ROUNDS) {
        reply = await say(feedback)
      }
    }
    if (state?.layout.items.some((i) => i.kind === 'wardrobe') && state.layout.workstations[0]) {
      const edited = editByHand(state)
      const link = `${SITE}/${shareHash(await encodeShare(edited))}`
      reply = await say(`Thanks. I changed a few things myself in the app and pressed Share. This is my version: ${link}\n\nWhat did I change?`)
      result.fromShare = count(changesNamed(reply))
      if (result.fromShare < 3) {
        const brief = aiBrief(edited.layout, runChecks(resolveScene(edited.layout, edited.person), edited.power), SITE, state.layout)
        reply = await say(`I pressed "Use with AI" and "Copy for AI" in the app, and this is what it gave me. What did I change?\n\n${brief}`)
        result.fromCopy = count(changesNamed(reply))
      }
      reply = await say('Keep everything as I have it now, and add a nightstand next to the bed. Send me the link.')
      const last = await openReply(reply)
      result.kept = last.state ? editsKept(edited, last.state) : { problem: last.problem }
    }
  } catch (e) {
    result.error = String(e)
  }
  return { result, log }
}

const setups = args.setup.split(',')
for (const s of setups) {
  if (!SETUPS[s]) {
    throw new Error(`unknown setup '${s}': use ${Object.keys(SETUPS).join(', ')}`)
  }
}
const runs = await Promise.all(setups.map(runSetup))
site.close()
await vite.close()

mkdirSync('agent-test-results', { recursive: true })
const file = join('agent-test-results', `${args.label}.json`)
writeFileSync(file, JSON.stringify({ model: args.model, runs }, null, 2))

for (const { result: r } of runs) {
  const kept = r.kept === null ? 'not reached' : (r.kept.problem ?? `${count(r.kept)}/4 (${JSON.stringify(r.kept)})`)
  console.log(`\n${r.setup} (${args.model}, $${r.cost.toFixed(2)}, ${r.denied} blocked commands)`)
  console.log(`  room as asked:           ${r.asAsked ? `yes, in ${r.rounds} round(s)` : `no, after ${r.rounds}: ${r.leftWrong.join('; ') || 'nothing opened'}`}`)
  console.log(`  answers that wouldn't open: ${r.broken}`)
  console.log(`  changes read from Share: ${r.fromShare ?? 'not reached'}/3`)
  console.log(`  changes read from Copy for AI: ${r.fromCopy === null ? 'not needed' : `${r.fromCopy}/3`}`)
  console.log(`  my changes kept, nightstand added: ${kept}`)
  if (r.error) {
    console.log(`  ERROR: ${r.error}`)
    process.exitCode = 1
  }
}
console.log(`\nConversations: ${file}`)
