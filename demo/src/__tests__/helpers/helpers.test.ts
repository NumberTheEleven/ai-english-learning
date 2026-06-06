import { describe, it, expect } from 'vitest'
import { createMockLLMResponse, createMockMessages } from './mock-llm'
import { createMockAdapter, createMockASRResult } from './mock-adapter'
import {
  createTestLearnerState,
  createTestConversationHistory,
  createTestGrammarError,
  createTestPronunciationScores,
} from './test-state'

describe('mock-llm', () => {
  it('should create mock LLM response with defaults', () => {
    const result = createMockLLMResponse()
    expect(result.content).toBeTruthy()
    expect(result.usage).toBeDefined()
    expect(result.usage!.inputTokens).toBe(50)
  })

  it('should create mock messages for ielts scenario', () => {
    const messages = createMockMessages('ielts')
    expect(messages).toHaveLength(2)
    expect(messages[0].type).toBe('system')
    expect(messages[1].type).toBe('user')
  })
})

describe('mock-adapter', () => {
  it('should create mock adapter with all methods stubbed', () => {
    const adapter = createMockAdapter()
    expect(adapter.generate).toBeDefined()
    expect(adapter.generateStructured).toBeDefined()
    expect(adapter.stream).toBeDefined()
    expect(adapter.synthesize).toBeDefined()
  })

  it('should return mock LLM response from generate()', async () => {
    const adapter = createMockAdapter()
    const result = await adapter.generate([{ type: 'user', content: 'Hello' }])
    expect(result.content).toBeTruthy()
  })

  it('should create mock ASR result with overrides', () => {
    const result = createMockASRResult({ confidence: 0.5 })
    expect(result.confidence).toBe(0.5)
    expect(result.isFinal).toBe(true)
  })
})

describe('test-state', () => {
  it('should create test learner state with defaults', () => {
    const state = createTestLearnerState()
    expect(state.sessionId).toBe('test-session-001')
    expect(state.currentMode).toBe('free_talk')
    expect(state.cefrLevel).toBe('B1')
    expect(state.conversationHistory).toEqual([])
    expect(state.guardRetryCount).toBe(0)
  })

  it('should allow partial overrides', () => {
    const state = createTestLearnerState({
      cefrLevel: 'C1',
      transcriptText: 'Hello world',
    })
    expect(state.cefrLevel).toBe('C1')
    expect(state.transcriptText).toBe('Hello world')
    expect(state.sessionId).toBe('test-session-001')
  })

  it('should create conversation history with correct turn count', () => {
    const history = createTestConversationHistory(2)
    expect(history).toHaveLength(4) // 2 user + 2 assistant
    expect(history[0].role).toBe('user')
    expect(history[1].role).toBe('assistant')
  })

  it('should create test grammar error', () => {
    const error = createTestGrammarError()
    expect(error.errorType).toBe('tense')
    expect(error.originalText).toBeTruthy()
    expect(error.explanationCn).toBeTruthy()
  })

  it('should create test pronunciation scores', () => {
    const scores = createTestPronunciationScores({ accuracyScore: 95 })
    expect(scores.accuracyScore).toBe(95)
    expect(scores.fluencyScore).toBe(80)
  })
})