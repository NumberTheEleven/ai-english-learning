import { vi } from 'vitest'
import type {
  LLMMessage,
  LLMResult,
  StructuredLLMResult,
  TTSResult,
  ASRResult,
  PronunciationResult,
} from '@/lib/adapters/types'
import { createMockLLMResponse, createMockStructuredResponse } from './mock-llm'

/**
 * Generic mock adapter factory. Returns a vitest-mocked object
 * with all common adapter methods stubbed.
 *
 * Usage:
 *   const mockAdapter = createMockAdapter()
 *   mockAdapter.generate.mockResolvedValue(createMockLLMResponse())
 */
export function createMockAdapter() {
  return {
    // LLM adapter methods
    generate: vi.fn<[LLMMessage[]], Promise<LLMResult>>().mockResolvedValue(
      createMockLLMResponse(),
    ),
    generateStructured: vi
      .fn<[LLMMessage[], Record<string, unknown>], Promise<StructuredLLMResult<unknown>>>()
      .mockResolvedValue(
        createMockStructuredResponse({ passed: true }),
      ),
    stream: vi
      .fn<[LLMMessage[]], AsyncGenerator<string>>()
      .mockImplementation(async function* () {
        yield 'Hello'
        yield '!'
        yield ' How'
        yield ' are'
        yield ' you?'
      }),

    // TTS adapter methods
    synthesize: vi.fn<[string], Promise<TTSResult>>().mockResolvedValue({
      audioData: new ArrayBuffer(160),
      duration: 1.0,
      format: 'pcm_s16le',
    }),
    cancel: vi.fn(),

    // ASR adapter methods
    connect: vi.fn(),
    sendAudio: vi.fn(),
    sendFinal: vi.fn(),
    disconnect: vi.fn(),

    // Pronunciation adapter methods
    assessPronunciation: vi
      .fn<[ArrayBuffer, string], Promise<PronunciationResult>>()
      .mockResolvedValue({
        accuracyScore: 85,
        fluencyScore: 80,
        completenessScore: 90,
        prosodyScore: 75,
        pronScore: 82,
        words: [
          {
            word: 'hello',
            accuracyScore: 90,
            errorType: 'None',
            phonemes: [{ phoneme: 'h', accuracyScore: 95 }],
          },
        ],
      }),
    getAccessToken: vi.fn<[], Promise<string>>().mockResolvedValue('mock-token'),
    getTokenUrl: vi.fn<[], string>().mockReturnValue('https://mock.token.url'),
    getAssessmentUrl: vi
      .fn<[], string>()
      .mockReturnValue('https://mock.assessment.url'),

    // Identity
    _mockType: 'GenericMockAdapter' as const,
  }
}

/**
 * Creates a mock Deepgram ASR result for testing.
 */
export function createMockASRResult(overrides?: Partial<ASRResult>): ASRResult {
  return {
    transcript: 'Hello, how are you?',
    isFinal: true,
    confidence: 0.95,
    words: [
      { word: 'Hello', start: 0.0, end: 0.5, confidence: 0.98 },
      { word: 'how', start: 0.6, end: 0.8, confidence: 0.95 },
      { word: 'are', start: 0.9, end: 1.1, confidence: 0.93 },
      { word: 'you', start: 1.2, end: 1.4, confidence: 0.94 },
    ],
    ...overrides,
  }
}

export type MockAdapter = ReturnType<typeof createMockAdapter>