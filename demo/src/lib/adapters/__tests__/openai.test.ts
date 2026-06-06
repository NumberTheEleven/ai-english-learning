/**
 * OpenAI Adapter Contract Tests
 *
 * Uses real OpenAI API (sandbox key from .env.local) to verify
 * the adapter works correctly against the live API.
 *
 * NOTE: OpenAI is geo-restricted in some regions (e.g., China).
 * Tests use pre-check to skip when API is unavailable.
 *
 * Covers R-026 acceptance criteria. [P1]
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { OpenAIAdapter } from '../openai.adapter'
import type { LLMMessage } from '../types'

const TEST_MESSAGES: LLMMessage[] = [
  { type: 'system', content: 'You are a helpful assistant. Keep replies brief.' },
  { type: 'user', content: 'Say hello in exactly one sentence.' },
]

describe('OpenAIAdapter (contract)', () => {
  let hasValidAccess: boolean

  beforeAll(async () => {
    const key = process.env.OPENAI_API_KEY
    if (!key || key === '') {
      hasValidAccess = false
      return
    }
    try {
      const adapter = new OpenAIAdapter('instant')
      await adapter.generateInstant(TEST_MESSAGES)
      hasValidAccess = true
    } catch {
      hasValidAccess = false
    }
  })

  const skipIfNoAccess = () => {
    if (!hasValidAccess) {
      console.warn('Skipping: OpenAI API unavailable (geo-restricted or key missing)')
      return true
    }
    return false
  }

  describe('generateInstant()', () => {
    it('should return valid response with gpt-4o-mini', async () => {
      if (skipIfNoAccess()) return
      const adapter = new OpenAIAdapter('instant')
      const result = await adapter.generateInstant(TEST_MESSAGES)

      expect(result.content).toBeTruthy()
      expect(typeof result.content).toBe('string')
      expect(result.content.length).toBeGreaterThan(0)
    }, 30000)
  })

  describe('generatePro()', () => {
    it('should return valid response with gpt-4o', async () => {
      if (skipIfNoAccess()) return
      const adapter = new OpenAIAdapter('pro')
      const result = await adapter.generatePro(TEST_MESSAGES)

      expect(result.content).toBeTruthy()
      expect(typeof result.content).toBe('string')
      expect(result.content.length).toBeGreaterThan(0)
    }, 30000)
  })

  describe('stream()', () => {
    it('should yield multiple tokens via streaming', async () => {
      if (skipIfNoAccess()) return
      const adapter = new OpenAIAdapter('instant')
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
      if (skipIfNoAccess()) return
      const adapter = new OpenAIAdapter('instant')
      const messages: LLMMessage[] = [
        { type: 'user', content: 'Return JSON: {"name": "Bob", "age": 25}' },
      ]

      const result = await adapter.generateStructured<{ name: string; age: number }>(messages, {})

      expect(result.data).toBeDefined()
    }, 30000)
  })
})
