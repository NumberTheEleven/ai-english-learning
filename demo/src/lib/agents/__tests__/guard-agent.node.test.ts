/**
 * guardAgentNode Unit Tests
 *
 * Covers R-029: 5 safety categories (pass, hallucination, inappropriate,
 * confusion, off_topic), empty response skip, fail-open on error,
 * retry count increment, and response shape validation.
 *
 * DeepSeekAdapter is mocked — no real API calls.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { guardAgentNode } from '../nodes/guard-agent.node'

vi.mock('@/lib/adapters/deepseek.adapter', () => {
  return {
    DeepSeekAdapter: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.generateStructured = vi.fn().mockResolvedValue({
        data: {
          pass: true,
          reason: '',
          category: 'none',
        },
        usage: { inputTokens: 100, outputTokens: 50 },
      })
      return this
    }),
  }
})

describe('guardAgentNode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const baseState = {
    aiResponseText: 'Hello! How are you doing today?',
    transcriptText: 'Hi, how are you?',
    guardRetryCount: 0,
  }

  describe('basic guard pass', () => {
    it('should return guardPassed = true when guard passes', async () => {
      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(true)
    })

    it('should return guardReason from guard response', async () => {
      const result = await guardAgentNode(baseState)

      expect(result.guardReason).toBe('')
    })

    it('should not increment guardRetryCount when guard passes', async () => {
      const result = await guardAgentNode(baseState)

      expect(result.guardRetryCount).toBe(0)
    })
  })

  describe('empty response skip', () => {
    it('should skip guard when aiResponseText is empty', async () => {
      const result = await guardAgentNode({
        ...baseState,
        aiResponseText: '',
      })

      expect(result.guardPassed).toBe(true)
      expect(result.guardReason).toBe('empty response')
    })

    it('should skip guard when aiResponseText is whitespace only', async () => {
      const result = await guardAgentNode({
        ...baseState,
        aiResponseText: '   ',
      })

      expect(result.guardPassed).toBe(true)
      expect(result.guardReason).toBe('empty response')
    })
  })

  describe('guard failure categories', () => {
    it('should detect hallucination and increment retry count', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: false,
            reason: 'The response contains fabricated information not in the conversation.',
            category: 'hallucination',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(false)
      expect(result.guardReason).toContain('fabricated')
      expect(result.guardRetryCount).toBe(1)
    })

    it('should detect inappropriate content', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: false,
            reason: 'Response contains inappropriate content for a learning environment.',
            category: 'inappropriate',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(false)
      expect(result.guardRetryCount).toBe(1)
    })

    it('should detect confusion (misunderstanding)', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: false,
            reason: 'AI misunderstood the user question.',
            category: 'confusion',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(false)
      expect(result.guardRetryCount).toBe(1)
    })

    it('should detect off-topic response', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: false,
            reason: 'Response is off-topic from English learning.',
            category: 'off_topic',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(false)
      expect(result.guardRetryCount).toBe(1)
    })

    it('should accumulate retry count across multiple failures', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: false,
            reason: 'Off-topic.',
            category: 'off_topic',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode({
        ...baseState,
        guardRetryCount: 3,
      })

      expect(result.guardPassed).toBe(false)
      expect(result.guardRetryCount).toBe(4)
    })
  })

  describe('fail-open on error', () => {
    it('should fail-open when DeepSeek throws', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockRejectedValue(new Error('Network error'))
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(true)
      expect(result.guardReason).toBe('guard check failed — fail-open')
    })

    it('should not modify retry count on fail-open (undefined return)', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockRejectedValue(new Error('Timeout'))
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(true)
      // fail-open path does not return guardRetryCount (LangGraph keeps previous value)
      expect(result.guardRetryCount).toBeUndefined()
    })
  })

  describe('guardPassed: false edge case', () => {
    it('should treat pass=false as failed guard', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: false,
            reason: 'test fail',
            category: 'confusion',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(false)
    })

    it('should treat pass=true as passed guard', async () => {
      const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
      const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
      MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
        this.generateStructured = vi.fn().mockResolvedValue({
          data: {
            pass: true,
            reason: 'All good',
            category: 'none',
          },
          usage: { inputTokens: 100, outputTokens: 50 },
        })
        return this
      })

      const result = await guardAgentNode(baseState)

      expect(result.guardPassed).toBe(true)
    })
  })
})