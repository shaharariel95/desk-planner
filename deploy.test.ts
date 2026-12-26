import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { loadEnv } from 'vite'
import { describe, expect, it } from 'vitest'
import { readHeaders, renderGuides } from './vite.config.ts'

describe('the site address', () => {
  const siteUrl = loadEnv('production', process.cwd(), 'VITE_').VITE_SITE_URL

  it('is one setting, which fills in llms.txt with full addresses', () => {
    expect(siteUrl).toBe('https://desk.shaharariel.dev')
    const pages = renderGuides(siteUrl!)
    const llms = pages['llms-full.txt']!
    for (const text of Object.values(pages)) {
      expect(text).not.toContain('%VITE_SITE_URL%')
    }
    expect(llms).toContain('https://desk.shaharariel.dev/#z=')
    expect(llms).toContain('](https://desk.shaharariel.dev/#r=')
    expect(existsSync('public/llms.txt')).toBe(false)
  })

  it('links every guide from llms.txt, only to pages that exist, and puts each part in llms-full.txt', () => {
    const pages = renderGuides('https://desk.example')
    const linked = Object.values(pages).flatMap((text) => [...text.matchAll(/https:\/\/desk\.example\/(llms[\w/-]*\.txt)/g)].map((m) => m[1]!))
    expect([...new Set(linked)].sort()).toEqual(Object.keys(pages).sort())
    for (const [path, text] of Object.entries(pages)) {
      if (path.startsWith('llms/')) {
        expect(pages['llms.txt']).toContain(`/${path}`)
        expect(pages['llms-full.txt']).toContain(text)
      }
    }
    expect(pages['llms-full.txt']!.match(/^## Links$/gm)).toHaveLength(1)
  })

  it('fills in the hidden text in index.html too', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain('%VITE_SITE_URL%/llms.txt')
    expect(html).not.toContain('desk.shaharariel.dev')
  })

  it('refuses to build llms.txt without an address', () => {
    expect(() => renderGuides('')).toThrow('VITE_SITE_URL')
  })
})

const python = ['python', 'python3'].find((name) => spawnSync(name, ['--version']).status === 0)

describe('the recipe in llms.txt for reading a link', () => {
  it.skipIf(!python)('prints what a Share link holds, run as it is', () => {
    const code = [...renderGuides('https://desk.example')['llms/json.txt']!.matchAll(/```python\n([\s\S]*?)```/g)].map((m) => m[1]!).find((c) => c.includes('zlib.decompress'))
    expect(code).toContain('link = "')
    const plan = JSON.stringify({ layout: { name: 'Zoë’s room', items: [{ id: 'bed', x: 45 }] } })
    const link = `https://desk.example/#s=${deflateRawSync(plan).toString('base64url')}`
    const out = spawnSync(python!, ['-c', code!.replace(/link = ".*"/, `link = "${link}"`)], { encoding: 'utf8' })
    expect(out.stderr).toBe('')
    expect(JSON.parse(out.stdout)).toEqual(JSON.parse(plan))
  })
})

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split(';').map((part) => {
      const [name, ...values] = part.trim().split(/\s+/)
      return [name, values]
    }),
  )
}

describe('deploy headers', () => {
  const headers = readHeaders()

  it('sends a strict content security policy', () => {
    const csp = directives(headers['Content-Security-Policy'])
    expect(csp.get('default-src')).toEqual(["'self'"])
    expect(csp.get('script-src')).toEqual(["'self'"])
    expect(csp.get('frame-ancestors')).toEqual(["'none'"])
    expect(csp.get('object-src')).toEqual(["'none'"])
    expect(csp.get('base-uri')).toEqual(["'none'"])
    expect(csp.get('form-action')).toEqual(["'none'"])
    const allowed = new Set(["'self'", "'none'", "'unsafe-inline'", 'data:', 'blob:'])
    for (const values of csp.values()) {
      for (const value of values) {
        expect(allowed).toContain(value)
      }
    }
  })

  it('sends the other security headers', () => {
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('no-referrer')
    expect(headers['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()')
  })

  it('applies the headers to every path on Pages and in vite preview', async () => {
    expect(readFileSync('public/_headers', 'utf8').split('\n')[0]).toBe('/*')
    const config = (await import('./vite.config.ts')).default
    expect(config.preview?.headers).toEqual(headers)
  })
})
