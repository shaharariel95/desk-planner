import { readFileSync } from 'node:fs'
import { text } from 'node:stream/consumers'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

export function readHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  let inAllPaths = false
  for (const line of readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\r?\n/)) {
    if (line.trim() === '') {
      continue
    }
    if (!/^\s/.test(line)) {
      inAllPaths = line.trim() === '/*'
      continue
    }
    const colon = line.indexOf(':')
    if (inAllPaths && colon > 0) {
      headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
    }
  }
  return headers
}

const SITE_URL = '%VITE_SITE_URL%'

const GUIDE_PARTS = ['llms/furniture.txt', 'llms/json.txt', 'llms/app.txt']
const LINKS = '## Links\n'

/** The guides for AI assistants by path, with the site address from `.env` in place of every `%VITE_SITE_URL%`. */
export function renderGuides(siteUrl: string): Record<string, string> {
  if (siteUrl === '') {
    throw new Error('Set VITE_SITE_URL in .env to the address the site is served from.')
  }
  const read = (path: string): string => readFileSync(new URL(`./${path}`, import.meta.url), 'utf8').replaceAll(SITE_URL, siteUrl)
  const main = read('llms.txt')
  const parts = GUIDE_PARTS.map((path) => [path, read(path)] as const)
  const links = main.indexOf(LINKS)
  const full = [main.slice(0, links), ...parts.map(([, text]) => `${text}\n`), main.slice(links)].join('')
  return { 'llms.txt': main, ...Object.fromEntries(parts), 'llms-full.txt': full }
}

/** Serves the guides in dev and writes them into the build, since files in public/ are copied untouched. */
function guides(): Plugin {
  let siteUrl = ''
  return {
    name: 'guides',
    configResolved(config) {
      siteUrl = config.env.VITE_SITE_URL ?? ''
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const guide = renderGuides(siteUrl)[(req.url ?? '').slice(1).replace(/\?.*/, '')]
        if (guide === undefined) {
          next()
          return
        }
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(guide)
      })
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(renderGuides(siteUrl))) {
        this.emitFile({ type: 'asset', fileName, source })
      }
    },
  }
}

/** Writes the commit Cloudflare Pages is building to version.txt, for `/check` to show. */
function versionTxt(): Plugin {
  return {
    name: 'version-txt',
    generateBundle() {
      const commit = process.env.CF_PAGES_COMMIT_SHA
      if (commit) {
        this.emitFile({ type: 'asset', fileName: 'version.txt', source: `${commit}\n` })
      }
    },
  }
}

/** Answers `/check` and `/c/` in dev, as `functions/` does on Cloudflare Pages. */
function checkAddress(): Plugin {
  return {
    name: 'check-address',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!/^\/(check|c)(?=[/?]|$)/.test(req.url ?? '')) {
          next()
          return
        }
        try {
          const { answerCheck } = await server.ssrLoadModule('/src/check/answerCheck.ts')
          const body = req.method === 'POST' ? await text(req) : undefined
          const answer: Response = await answerCheck(new Request(`http://${req.headers.host}${req.originalUrl}`, { method: req.method, body }))
          res.writeHead(answer.status, Object.fromEntries(answer.headers))
          res.end(await answer.text())
        } catch (e) {
          next(e)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), guides(), versionTxt(), checkAddress()],
  preview: { headers: readHeaders() },
})
