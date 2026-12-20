import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readHeaders } from './vite.config.ts'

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
