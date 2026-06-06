/**
 * pronunciationEvaluatorNode Unit Tests
 *
 * Covers R-030: empty transcript handling, scores pass-through,
 * feedback prompt generation, and edge cases.
 *
 * Pure function — no external dependencies or mocking needed.
 */

import { describe, it, expect } from 'vitest'
import { pronunciationEvaluatorNode } from '../nodes/pronunciation-evaluator.node'
import { createTestPronunciationScores } from '@/__tests__/helpers/test-state'

describe('pronunciationEvaluatorNode', () => {
  const baseState = {
    transcriptText: 'Hello world',
    sessionId: 'test-session-001',
    pronunciationScores: null,
    phonemeErrors: [],
  }

  describe('empty transcript', () => {
    it('should return null scores when transcript is empty', async () => {
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        transcriptText: '',
      })

      expect(result.pronunciationScores).toBeNull()
      expect(result.phonemeErrors).toEqual([])
    })

    it('should return null scores when transcript is whitespace only', async () => {
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        transcriptText: '   ',
      })

      expect(result.pronunciationScores).toBeNull()
      expect(result.phonemeErrors).toEqual([])
    })
  })

  describe('with scores provided', () => {
    it('should generate feedback prompt when pronScore is available', async () => {
      const scores = createTestPronunciationScores({ pronScore: 82 })
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: scores,
      })

      expect(result.pronunciationFeedbackPrompt).toBeTruthy()
      expect(typeof result.pronunciationFeedbackPrompt).toBe('string')
      expect(result.pronunciationFeedbackPrompt).toContain('Scores:')
      expect(result.pronunciationFeedbackPrompt).toContain('Accuracy: 85/100')
      expect(result.pronunciationFeedbackPrompt).toContain('Fluency: 80/100')
      expect(result.pronunciationFeedbackPrompt).toContain('Completeness: 90/100')
      expect(result.pronunciationFeedbackPrompt).toContain('Prosody: 75/100')
      expect(result.pronunciationFeedbackPrompt).toContain('Overall: 82/100')
    })

    it('should include phoneme errors in feedback prompt', async () => {
      const scores = createTestPronunciationScores({ pronScore: 70 })
      const phonemeErrors = [
        {
          phonemeExpected: 'θ',
          phonemeActual: 's',
          word: 'think',
          confidence: 0.3,
        },
        {
          phonemeExpected: 'ð',
          phonemeActual: 'd',
          word: 'the',
          confidence: 0.5,
        },
      ]

      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: scores,
        phonemeErrors,
      })

      expect(result.pronunciationFeedbackPrompt).toContain('think')
      expect(result.pronunciationFeedbackPrompt).toContain('/θ/')
      expect(result.pronunciationFeedbackPrompt).toContain('/s/')
      expect(result.pronunciationFeedbackPrompt).toContain('the')
    })

    it('should handle empty phoneme errors array', async () => {
      const scores = createTestPronunciationScores({ pronScore: 90 })
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: scores,
        phonemeErrors: [],
      })

      expect(result.pronunciationFeedbackPrompt).toContain('No phoneme-level errors detected')
    })

    it('should handle zero scores', async () => {
      const scores = createTestPronunciationScores({
        pronScore: 0,
        accuracyScore: 0,
        fluencyScore: 0,
        completenessScore: 0,
        prosodyScore: 0,
      })

      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: scores,
      })

      expect(result.pronunciationFeedbackPrompt).toContain('Accuracy: 0/100')
      expect(result.pronunciationFeedbackPrompt).toContain('Overall: 0/100')
    })

    it('should handle perfect scores', async () => {
      const scores = createTestPronunciationScores({
        pronScore: 100,
        accuracyScore: 100,
        fluencyScore: 100,
        completenessScore: 100,
        prosodyScore: 100,
      })

      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: scores,
      })

      expect(result.pronunciationFeedbackPrompt).toContain('Accuracy: 100/100')
    })
  })

  describe('without scores', () => {
    it('should pass through null scores', async () => {
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: null,
      })

      expect(result.pronunciationScores).toBeNull()
      expect(result.phonemeErrors).toEqual([])
    })

    it('should pass through null pronScore in scores object', async () => {
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: {
          accuracyScore: 80,
          fluencyScore: 75,
          completenessScore: 85,
          prosodyScore: 70,
          pronScore: null,
        },
      })

      // pronScore is null, so falls through to pass-through branch
      expect(result.pronunciationScores).toEqual({
        accuracyScore: 80,
        fluencyScore: 75,
        completenessScore: 85,
        prosodyScore: 70,
        pronScore: null,
      })
    })

    it('should not generate feedback prompt when scores are missing', async () => {
      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: null,
      })

      expect(result.pronunciationFeedbackPrompt).toBeUndefined()
    })
  })

  describe('phoneme errors sorting', () => {
    it('should sort phoneme errors by confidence ascending (worst first)', async () => {
      const scores = createTestPronunciationScores({ pronScore: 60 })
      const phonemeErrors = [
        { phonemeExpected: 'a', phonemeActual: 'b', word: 'word1', confidence: 0.8 },
        { phonemeExpected: 'c', phonemeActual: 'd', word: 'word2', confidence: 0.1 },
        { phonemeExpected: 'e', phonemeActual: 'f', word: 'word3', confidence: 0.5 },
      ]

      const result = await pronunciationEvaluatorNode({
        ...baseState,
        pronunciationScores: scores,
        phonemeErrors,
      })

      const prompt = result.pronunciationFeedbackPrompt
      // The lowest confidence (0.1 = word2) should appear first
      const word2Index = prompt.indexOf('word2')
      const word1Index = prompt.indexOf('word1')
      const word3Index = prompt.indexOf('word3')

      expect(word2Index).toBeLessThan(word3Index)
      expect(word3Index).toBeLessThan(word1Index)
    })
  })
})