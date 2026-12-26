import { describe, expect, it } from 'vitest'
import { consoleGreeting } from './consoleGreeting'

describe('the console greeting', () => {
  const text = consoleGreeting('https://desk.example')

  it('draws the room with every wall line the same width', () => {
    const walls = text.split('\n').filter((l) => /^ [┌│└]/.test(l))
    expect(walls.length).toBeGreaterThan(5)
    expect(new Set(walls.map((l) => [...l].length)).size).toBe(1)
  })

  it('tells people and agents how to use it with an AI', () => {
    expect(text).toContain('https://desk.example/llms.txt')
    expect(text).toContain('https://desk.example/#c=room:400x340;')
    expect(text).toContain('Use with AI')
  })
})
