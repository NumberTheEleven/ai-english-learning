/**
 * orchestratorNode Unit Tests
 *
 * Covers R-027: transcript normalization, edge cases, and state reset.
 * Pure function — no external dependencies or mocking needed.
 */

import { describe, it, expect } from 'vitest'
import { orchestratorNode } from '../nodes/orchestrator.node'

describe('orchestratorNode', () => {
  describe('transcript normalization', () => {
    it('should trim leading/trailing whitespace', async () => {
      const result = await orchestratorNode({
        transcriptText: '  Hello world  ',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('Hello world')
    })

    it('should handle empty string', async () => {
      const result = await orchestratorNode({
        transcriptText: '',
        isFinalTranscript: false,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('')
    })

    it('should handle whitespace-only string', async () => {
      const result = await orchestratorNode({
        transcriptText: '   \t\n  ',
        isFinalTranscript: false,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('')
    })

    it('should handle null transcript (?? fallback)', async () => {
      const result = await orchestratorNode({
        transcriptText: null as unknown as string,
        isFinalTranscript: false,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('')
    })

    it('should handle undefined transcript (?? fallback)', async () => {
      const result = await orchestratorNode({
        transcriptText: undefined as unknown as string,
        isFinalTranscript: false,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('')
    })

    it('should preserve special characters', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Café — résumé... "Hello!"',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('Café — résumé... "Hello!"')
    })

    it('should preserve long text', async () => {
      const longText = 'A'.repeat(1000)
      const result = await orchestratorNode({
        transcriptText: longText,
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe(longText)
    })
  })

  describe('flag pass-through', () => {
    it('should pass through isFinalTranscript = true', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Hello',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.isFinalTranscript).toBe(true)
    })

    it('should pass through isFinalTranscript = false', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Hello',
        isFinalTranscript: false,
        sessionComplete: false,
      })

      expect(result.isFinalTranscript).toBe(false)
    })

    it('should pass through sessionComplete = true', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Goodbye',
        isFinalTranscript: true,
        sessionComplete: true,
      })

      expect(result.sessionComplete).toBe(true)
    })

    it('should pass through sessionComplete = false', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Hello',
        isFinalTranscript: false,
        sessionComplete: false,
      })

      expect(result.sessionComplete).toBe(false)
    })
  })

  describe('state reset', () => {
    it('should reset aiResponseText to empty string', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Hello',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.aiResponseText).toBe('')
    })

    it('should reset error to null', async () => {
      const result = await orchestratorNode({
        transcriptText: 'Hello',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.error).toBeNull()
    })
  })

  describe('non-English transcripts', () => {
    it('should handle Chinese text', async () => {
      const result = await orchestratorNode({
        transcriptText: '  你好，世界  ',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('你好，世界')
    })

    it('should handle mixed CJK and English', async () => {
      const result = await orchestratorNode({
        transcriptText: '  我想 practice English  ',
        isFinalTranscript: true,
        sessionComplete: false,
      })

      expect(result.transcriptText).toBe('我想 practice English')
    })
  })
})