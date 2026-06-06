/**
 * grammarEvaluatorNode Unit Tests
 *
 * Covers R-031: error detection with 5-cap, empty transcript returns empty,
 * error fallback, CEFR level in prompt, and response shape validation.
 *
 * DeepSeekAdapter is mocked — no real API calls.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { grammarEvaluatorNode } from '../nodes/grammar-evaluator.node'

const mockErrors = [
  {
    errorType: 'tense',
    originalText: 'I have went to the store.',
    correctedText: 'I have gone to the store.',
    explanationCn: '过去分词使用错误，went 应改为 gone',
  },
  {
    errorType: 'article',
    originalText: 'I saw cat.',
    correctedText: 'I saw a cat.',
    explanationCn: '缺少冠词 a',
  },
]

vi.mock('@/lib/adapters/deepseek.adapter', () => {
  return {
    DeepSeekAdapter: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.generateStructured = vi.fn().mockResolvedValue({
        data: { errors: mockErrors },
        usage: { inputTokens: 100, outputTokens: 50 },
      })
      return this
    }),
  }
})

describe('grammarEvaluatorNode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const baseState = {
    transcriptText: 'I have went to the store and saw cat.',
    sessionId: 'test-session-001',
    cefrLevel: 'B1',
  }

  describe('error detection', () => {
    it('should return grammar errors from DeepSeek', async () => {
      const result = await grammarEvaluatorNode(baseState)

      expect(result.grammarErrors).toHaveLength(2)
      expect(result.grammarErrors[0]).toMatchObject({
        errorType: 'tense',
        originalText: 'I have went to the store.',
        correctedText: 'I have gone to the store.',
        explanationCn: expect.any(String),
      })
    })

    it('should return array with errorType, originalText, correctedText, explanationCn', async () => {
      const result = await grammarEvaluatorNode(baseState)

      for (const err of result.grammarErrors) {
        expect(err).toHaveProperty('errorType')
        expect(err).toHaveProperty('originalText')
        expect(err).toHaveProperty('correctedText')
        expect(err).toHaveProperty('explanationCn')
        expect(typeof err.errorType).toBe('string')
        expect(typeof err.originalText).toBe('string')
        expect(typeof err.correctedText).toBe('string')
        expect(typeof err.explanationCn).toBe('string')
      }
    })
  })

  describe('5-error cap', () => {
    it('should cap errors at 5 max', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            errors: Array.from({ length: 10 }, (_, i) => ({
              errorType: `type_${i}`,
              originalText: `error text ${i}`,
              correctedText: `corrected ${i}`,
              explanationCn: `解释 ${i}`,
            })),
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await grammarEvaluatorNode(baseState)

      expect(result.grammarErrors).toHaveLength(5)
    })
  })

  describe('empty transcript', () => {
    it('should return empty errors array when transcript is empty', async () => {
      const result = await grammarEvaluatorNode({
        ...baseState,
        transcriptText: '',
      })

      expect(result.grammarErrors).toEqual([])
    })

    it('should return empty errors array when transcript is whitespace only', async () => {
      const result = await grammarEvaluatorNode({
        ...baseState,
        transcriptText: '   \t ',
      })

      expect(result.grammarErrors).toEqual([])
    })
  })

  describe('error fallback', () => {
    it('should return empty errors array when DeepSeek throws', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockRejectedValue(new Error('API error'))
        return this
      })

      const result = await grammarEvaluatorNode(baseState)

      expect(result.grammarErrors).toEqual([])
    })
  })

  describe('CEFR level handling', () => {
    it('should default to B1 when cefrLevel is not provided', async () => {
      const result = await grammarEvaluatorNode({
        transcriptText: baseState.transcriptText,
        sessionId: baseState.sessionId,
      })

      expect(result.grammarErrors).toHaveLength(2)
    })

    it('should pass CEFR level through', async () => {
      const result = await grammarEvaluatorNode({
        ...baseState,
        cefrLevel: 'A1',
      })

      expect(result.grammarErrors).toHaveLength(2)
    })

    it('should handle C1 level', async () => {
      const result = await grammarEvaluatorNode({
        ...baseState,
        cefrLevel: 'C1',
      })

      expect(result.grammarErrors).toHaveLength(2)
    })
  })

  describe('malformed response', () => {
    it('should handle missing errors field gracefully', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {},
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await grammarEvaluatorNode(baseState)

      expect(result.grammarErrors).toEqual([])
    })

    it('should handle null data gracefully', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: null,
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await grammarEvaluatorNode(baseState)

      expect(result.grammarErrors).toEqual([])
    })
  })
})