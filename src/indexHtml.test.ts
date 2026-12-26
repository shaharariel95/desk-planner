import { describe, expect, it } from 'vitest'
import html from '../index.html?raw'

describe('the page before the app runs', () => {
  it('points agents to llms.txt in the head and in text a fetcher without JavaScript reads', () => {
    expect(html).toContain('<link vite-ignore rel="describedby" type="text/plain" href="/llms.txt" />')
    const root = /<div id="root">([\s\S]*?)<\/div>\s*<script/.exec(html)?.[1] ?? ''
    expect(root).toContain('%VITE_SITE_URL%/llms.txt')
    expect(root).toContain('to-scale')
  })
})
