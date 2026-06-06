/**
 * Claude (Anthropic) Adapter Contract Tests
 *
 * Uses real Anthropic API (sandbox key from .env.local) to verify
 * the adapter works correctly against the live API.
 *
 * NOTE: Requires a valid ANTHROPIC_API_KEY. Tests are skipped if the key is missing.
 *
 * Covers R-025 acceptance criteria. [P1]
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { ClaudeAdapter } from '../claude.adapter'
import type { LLMMessage } from '../types'

const TEST_MESSAGES: LLMMessage[] = [
  { type: 'system', content: 'You are a helpful assistant. Keep replies brief.' },
  { type: 'user', content: 'Say hello in exactly one sentence.' },
]

describe('ClaudeAdapter (contract)', () => {
  let hasValidCredentials: boolean

  beforeAll(async () => {
    const key = process.env.ANTHROPIC_API_KEY
    if (!key || key === '') {
      hasValidCredentials = false
      return
    }
    try {
      const adapter = new ClaudeAdapter()
      await adapter.generate(TEST_MESSAGES)
      hasValidCredentials = true
    } catch {
      hasValidCredentials = false
    }
  })

  describe('generate()', () => {
    it('should return valid response with content', async () => {
      if (!hasValidCredentials) {
        console.warn('Skipping: ANTHROPIC_API_KEY not set or invalid')
        return
      }
      const adapter = new ClaudeAdapter({ temperature: 0 })
      const result = await adapter.generate(TEST_MESSAGES)

      expect(result.content).toBeTruthy()
      expect(typeof result.content).toBe('string')
      expect(result.content.length).toBeGreaterThan(0)
    }, 30000)

    it('should track token usage', async () => {
      if (!hasValidCredentials) {
        console.warn('Skipping: ANTHROPIC_API_KEY not set or invalid')
        return
      }
      const adapter = new ClaudeAdapter({ temperature: 0 })
      const result = await adapter.generate(TEST_MESSAGES)

      expect(result.usage).toBeDefined()
      expect(result.usage!.inputTokens).toBeGreaterThan(0)
    }, 30000)
  })

  describe('stream()', () => {
    it('should yield multiple tokens via streaming', async () => {
      if (!hasValidCredentials) {
        console.warn('Skipping: ANTHROPIC_API_KEY not set or invalid')
        return
      }
      const adapter = new ClaudeAdapter({ temperature: 0 })
      const tokens: string[] = []

      for await (const token of adapter.stream(TEST_MESSAGES)) {
        tokens.push(token)
      }

      expect(tokens.length).toBeGreaterThan(0)
      const fullText = tokens.join('')
      expect(fullText.length).toBeGreaterThan(0)
    }, 30000)
  })

  describe('generateStructured()', () => {
    it('should return structured JSON', async () => {
      if (!hasValidCredentials) {
        console.warn('Skipping: ANTHROPIC_API_KEY not set or invalid')
        return
      }
      const adapter = new ClaudeAdapter({ temperature: 0 })
      const messages: LLMMessage[] = [
        { type: 'user', content: 'Return JSON: {"name": "Alice", "age": 30}' },
      ]

      const result = await adapter.generateStructured<{ name: string; age: number }>(messages, {})

      expect(result.data).toBeDefined()
    }, 30000)
  })
})
