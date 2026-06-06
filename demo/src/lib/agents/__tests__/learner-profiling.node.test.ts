/**
 * learnerProfilingNode Unit Tests
 *
 * Covers R-032: 3-turn minimum, vocab/grammar/facts merge,
 * existing profile preservation, error fallback, and empty history.
 *
 * DeepSeekAdapter is mocked — no real API calls.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { learnerProfilingNode } from '../nodes/learner-profiling.node'
import type { ConversationEntry } from '../state'

const mockProfilingResult = {
  knownVocab: ['hello', 'goodbye', 'please'],
  weakGrammar: [
    { type: 'tense', count: 2 },
    { type: 'preposition', count: 1 },
  ],
  facts: { interests: 'music', topic_preference: 'travel' },
}

vi.mock('@/lib/adapters/deepseek.adapter', () => {
  return {
    DeepSeekAdapter: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.generateStructured = vi.fn().mockResolvedValue({
        data: mockProfilingResult,
        usage: { inputTokens: 200, outputTokens: 100 },
      })
      return this
    }),
  }
})

function makeHistory(turns: number): ConversationEntry[] {
  const history: ConversationEntry[] = []
  for (let i = 0; i < turns; i++) {
    history.push({
      role: 'user',
      text: `User message ${i + 1}`,
      timestamp: 1000 + i * 1000,
    })
    history.push({
      role: 'assistant',
      text: `Assistant response ${i + 1}`,
      timestamp: 1500 + i * 1000,
    })
  }
  return history
}

describe('learnerProfilingNode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const baseState = {
    conversationHistory: makeHistory(4), // 4 user transcripts
    profileFacts: { knownVocab: [], weakGrammar: [], facts: {} },
    userId: 1,
    sessionId: 'test-session-001',
  }

  describe('3-turn minimum', () => {
    it('should profile when user has 3 or more transcripts', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        conversationHistory: makeHistory(3),
      })

      expect(result.profileFacts).toBeDefined()
      expect(result.profileFacts.knownVocab).toBeTruthy()
    })

    it('should skip profiling when user has less than 3 transcripts', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        conversationHistory: makeHistory(2),
      })

      expect(result.profileFacts).toEqual({ knownVocab: [], weakGrammar: [], facts: {} })
    })

    it('should skip profiling with empty conversation history', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        conversationHistory: [],
      })

      expect(result.profileFacts).toEqual({ knownVocab: [], weakGrammar: [], facts: {} })
    })

    it('should skip profiling when only assistant messages exist (no user transcripts)', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        conversationHistory: [
          { role: 'assistant', text: 'Hello!', timestamp: 1000 },
          { role: 'assistant', text: 'How are you?', timestamp: 2000 },
          { role: 'assistant', text: 'Good!', timestamp: 3000 },
        ],
      })

      // 0 user transcripts < 3, so skip
      expect(result.profileFacts).toEqual({ knownVocab: [], weakGrammar: [], facts: {} })
    })
  })

  describe('vocab merge', () => {
    it('should merge new vocab with existing vocab', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {
          knownVocab: ['apple', 'banana'],
          weakGrammar: [],
          facts: {},
        },
      })

      expect(result.profileFacts.knownVocab).toContain('apple')
      expect(result.profileFacts.knownVocab).toContain('banana')
      expect(result.profileFacts.knownVocab).toContain('hello')
      expect(result.profileFacts.knownVocab).toContain('goodbye')
      expect(result.profileFacts.knownVocab).toContain('please')
    })

    it('should deduplicate vocab', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {
          knownVocab: ['hello', 'world'],
          weakGrammar: [],
          facts: {},
        },
      })

      const vocab = result.profileFacts.knownVocab as string[]
      const helloCount = vocab.filter((v) => v === 'hello').length
      expect(helloCount).toBe(1)
    })

    it('should cap vocab at 50 entries', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            knownVocab: Array.from({ length: 100 }, (_, i) => `word_${i}`),
            weakGrammar: [],
            facts: {},
          },
          usage: { inputTokens: 200, outputTokens: 100 },
        })
        return this
      })

      const result = await learnerProfilingNode(baseState)

      const vocab = result.profileFacts.knownVocab as string[]
      expect(vocab.length).toBeLessThanOrEqual(50)
    })
  })

  describe('grammar merge', () => {
    it('should merge grammar weak points by summing counts', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {
          knownVocab: [],
          weakGrammar: [{ type: 'tense', count: 3 }],
          facts: {},
        },
      })

      const grammar = result.profileFacts.weakGrammar as Array<{ type: string; count: number }>
      const tenseEntry = grammar.find((g) => g.type === 'tense')
      expect(tenseEntry?.count).toBe(5) // 3 (existing) + 2 (new)
    })

    it('should add new grammar types from profiling', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {
          knownVocab: [],
          weakGrammar: [],
          facts: {},
        },
      })

      const grammar = result.profileFacts.weakGrammar as Array<{ type: string; count: number }>
      expect(grammar.length).toBe(2)
      expect(grammar.find((g) => g.type === 'tense')).toBeTruthy()
      expect(grammar.find((g) => g.type === 'preposition')).toBeTruthy()
    })
  })

  describe('facts merge', () => {
    it('should merge new facts with existing facts', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {
          knownVocab: [],
          weakGrammar: [],
          facts: { age: 25 },
        },
      })

      expect(result.profileFacts.facts).toMatchObject({
        age: 25,
        interests: 'music',
        topic_preference: 'travel',
      })
    })

    it('should have new facts override existing on conflict', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {
          knownVocab: [],
          weakGrammar: [],
          facts: { interests: 'sports' },
        },
      })

      // New "music" from mock should override existing "sports"
      expect(result.profileFacts.facts).toMatchObject({
        interests: 'music',
      })
    })
  })

  describe('error fallback', () => {
    it('should return existing profileFacts when DeepSeek throws', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockRejectedValue(new Error('API error'))
        return this
      })

      const existingProfile = {
        knownVocab: ['existing_word'],
        weakGrammar: [{ type: 'article', count: 1 }],
        facts: { level: 'B1' },
      }

      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: existingProfile,
      })

      expect(result.profileFacts).toEqual(existingProfile)
    })
  })

  describe('preserve existing profile', () => {
    it('should provide defaults when profileFacts is empty object', async () => {
      const result = await learnerProfilingNode({
        ...baseState,
        profileFacts: {},
      })

      expect(result.profileFacts.knownVocab).toBeDefined()
      expect(result.profileFacts.weakGrammar).toBeDefined()
      expect(result.profileFacts.facts).toBeDefined()
    })

    it('should pass through existing profile when under 3 turns', async () => {
      const existingProfile = {
        knownVocab: ['word1', 'word2', 'word3'],
        weakGrammar: [{ type: 'tense', count: 1 }],
        facts: { hobby: 'reading' },
      }

      const result = await learnerProfilingNode({
        ...baseState,
        conversationHistory: makeHistory(1),
        profileFacts: existingProfile,
      })

      expect(result.profileFacts).toEqual(existingProfile)
    })
  })
})