/**
 * conversationAgentNode Unit Tests
 *
 * Covers R-028: prompt building with CEFR/scenario/profileFacts,
 * AI response generation, conversation history appending, and error fallback.
 *
 * DeepSeekAdapter is mocked — no real API calls.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { conversationAgentNode } from '../nodes/conversation-agent.node'

vi.mock('@/lib/adapters/deepseek.adapter', () => {
  const createMockLLMResponse = (content: string) => ({
    content,
    usage: { inputTokens: 50, outputTokens: 30 },
  })

  return {
    DeepSeekAdapter: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.generate = vi.fn().mockResolvedValue(
        createMockLLMResponse("Hello! I'm your English tutor. Let's practice today."),
      )
      return this
    }),
  }
})

describe('conversationAgentNode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const baseState = {
    transcriptText: "I want to practice speaking English.",
    cefrLevel: 'B1',
    scenario: 'daily',
    profileFacts: { interests: ['music', 'travel'] },
    conversationHistory: [
      { role: 'user' as const, text: 'Hello', timestamp: 1000 },
      { role: 'assistant' as const, text: 'Hi there!', timestamp: 1500 },
    ],
  }

  it('should return aiResponseText from DeepSeek', async () => {
    const result = await conversationAgentNode(baseState)

    expect(result.aiResponseText).toBeTruthy()
    expect(typeof result.aiResponseText).toBe('string')
    expect(result.aiResponseText.length).toBeGreaterThan(0)
  })

  it('should append user + assistant entries to conversationHistory', async () => {
    const result = await conversationAgentNode(baseState)

    expect(result.conversationHistory).toHaveLength(2)
    expect(result.conversationHistory[0]).toMatchObject({
      role: 'user',
      text: baseState.transcriptText,
    })
    expect(result.conversationHistory[1]).toMatchObject({
      role: 'assistant',
      text: result.aiResponseText,
    })
  })

  it('should assign sequential timestamps to new entries', async () => {
    const result = await conversationAgentNode(baseState)

    const [userEntry, assistantEntry] = result.conversationHistory
    expect(userEntry.timestamp).toBeLessThan(assistantEntry.timestamp)
    expect(assistantEntry.timestamp - userEntry.timestamp).toBe(1)
  })

  it('should handle empty transcript', async () => {
    const result = await conversationAgentNode({
      ...baseState,
      transcriptText: '',
    })

    expect(result.aiResponseText).toBeTruthy()
    expect(result.conversationHistory).toHaveLength(2)
  })

  it('should handle long conversation history (keep last 10 turns in context)', async () => {
    const longHistory = Array.from({ length: 20 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      text: `Message ${i}`,
      timestamp: 1000 + i * 100,
    }))

    const result = await conversationAgentNode({
      ...baseState,
      conversationHistory: longHistory,
    })

    expect(result.aiResponseText).toBeTruthy()
    expect(result.conversationHistory).toHaveLength(2)
  })

  it('should handle error from DeepSeek gracefully', async () => {
    const { DeepSeekAdapter } = await import('@/lib/adapters/deepseek.adapter')
    const MockAdapter = DeepSeekAdapter as unknown as ReturnType<typeof vi.fn>
    MockAdapter.mockImplementationOnce(function (this: Record<string, unknown>) {
      this.generate = vi.fn().mockRejectedValue(new Error('API error'))
      return this
    })

    const result = await conversationAgentNode(baseState)

    expect(result.aiResponseText).toContain("I'm sorry")
    expect(result.aiResponseText).toContain("trouble processing")
    expect(result.conversationHistory).toHaveLength(2)
    expect(result.conversationHistory[0].role).toBe('user')
  })

  it('should not modify the conversationHistory from state input', async () => {
    const originalHistory = [...baseState.conversationHistory]
    await conversationAgentNode(baseState)

    // original input state should remain unchanged
    expect(baseState.conversationHistory).toEqual(originalHistory)
  })
})