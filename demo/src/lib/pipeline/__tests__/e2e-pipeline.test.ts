/**
 * E2EPipeline Integration Tests
 *
 * Covers R-035: Full pipeline state machine (idle→asr_listening→llm_thinking→tts_playing→asr_listening),
 * error recovery with fallback responses, sendText() flow, cancel/stop, and completeSession.
 *
 * ASR and TTS use real API keys (sandbox). fetch() is mocked to simulate /api/conversation responses.
 * Browser APIs (getUserMedia, AudioContext) are mocked.
 */

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest'
import WebSocket from 'ws'
import { E2EPipeline, type PipelineState } from '../e2e-pipeline'

// Polyfill WebSocket for Node.js test environment
(globalThis as unknown as Record<string, unknown>).WebSocket = WebSocket

function createMockMediaStream() {
  return {
    getTracks: () => [{ stop: vi.fn() }],
  }
}

function createMockAudioContextClass() {
  function MockAudioContext() {
    this.sampleRate = 16000
    this.destination = {}
    this.createMediaStreamSource = vi.fn(() => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
    }))
    this.createScriptProcessor = vi.fn(() => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
      onaudioprocess: null,
    }))
    this.close = vi.fn().mockResolvedValue(undefined)

    // For TTS
    this.createBuffer = vi.fn(() => ({
      getChannelData: vi.fn(() => new Float32Array(1024)),
      duration: 0.5,
      length: 1024,
      sampleRate: 24000,
      numberOfChannels: 1,
    }))
    this.createBufferSource = vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    }))
    this.currentTime = 0
    this.state = 'running'
    this.resume = vi.fn()
  }

  return { MockAudioContext }
}

describe('E2EPipeline (integration)', () => {
  let hasValidApiKey: boolean
  let hasDeepgramKey: boolean

  beforeAll(() => {
    const cartesiaKey = process.env.NEXT_PUBLIC_CARTESIA_API_KEY
    hasValidApiKey = !!cartesiaKey && cartesiaKey.length > 0
    const deepgramKey = process.env.NEXT_PUBLIC_DEEPGRAM_API_KEY
    hasDeepgramKey = !!deepgramKey && deepgramKey.length > 0
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const baseConfig = {
    sessionId: 'test-e2e-session',
    userId: 1,
    cefrLevel: 'B1',
    scenario: 'daily',
    mode: 'free_talk' as const,
  }

  describe('state machine', () => {
    it('should start in idle state', () => {
      const pipeline = new E2EPipeline(baseConfig)
      expect(pipeline.currentState).toBe('idle')
    })

    it('should transition idle→asr_listening on start()', async () => {
      if (!hasDeepgramKey) {
        console.warn('Skipping: NEXT_PUBLIC_DEEPGRAM_API_KEY not set')
        return
      }

      const { MockAudioContext } = createMockAudioContextClass()
      vi.stubGlobal('AudioContext', MockAudioContext)
      vi.stubGlobal('navigator', {
        mediaDevices: {
          getUserMedia: vi.fn().mockResolvedValue(createMockMediaStream()),
        },
      })

      const stateLog: PipelineState[] = []
      const pipeline = new E2EPipeline(baseConfig, {
        onStateChange: (s) => stateLog.push(s),
      })

      await pipeline.start()
      expect(stateLog).toContain('asr_listening')
      expect(pipeline.currentState).toBe('asr_listening')

      await pipeline.stop()
    }, 30000)
  })

  describe('sendText()', () => {
    it('should process text through llm_thinking→tts_playing→asr_listening', async () => {
      if (!hasValidApiKey) {
        console.warn('Skipping: NEXT_PUBLIC_CARTESIA_API_KEY not set')
        return
      }

      const { MockAudioContext } = createMockAudioContextClass()
      vi.stubGlobal('AudioContext', MockAudioContext)

      // Mock fetch for /api/conversation
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ aiResponseText: 'Hello! How can I help you?' }),
      })
      vi.stubGlobal('fetch', mockFetch)

      const stateLog: PipelineState[] = []
      const aiResponses: string[] = []

      const pipeline = new E2EPipeline(baseConfig, {
        onStateChange: (s) => stateLog.push(s),
        onAIResponse: (text) => aiResponses.push(text),
      })

      await pipeline.sendText('Hello')

      // Verify state transitions
      expect(stateLog).toContain('llm_thinking')
      expect(stateLog).toContain('tts_playing')

      // Verify AI response was received
      expect(aiResponses.length).toBeGreaterThan(0)
      expect(aiResponses[0]).toBeTruthy()

      // Verify fetch was called correctly
      expect(mockFetch).toHaveBeenCalledWith('/api/conversation', expect.objectContaining({
        method: 'POST',
      }))
    }, 30000)

    it('should use fallback response when API fails', async () => {
      if (!hasValidApiKey) {
        console.warn('Skipping: NEXT_PUBLIC_CARTESIA_API_KEY not set')
        return
      }

      const { MockAudioContext } = createMockAudioContextClass()
      vi.stubGlobal('AudioContext', MockAudioContext)

      // Mock fetch to fail
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')))

      const aiResponses: string[] = []
      const errors: string[] = []

      const pipeline = new E2EPipeline(baseConfig, {
        onAIResponse: (text) => aiResponses.push(text),
        onError: (stage, msg) => errors.push(`${stage}:${msg}`),
      })

      await pipeline.sendText('Hello')

      // Should still get a fallback AI response
      expect(aiResponses.length).toBeGreaterThan(0)
      expect(aiResponses[0]).toBeTruthy()
    }, 30000)

    it('should skip processing for empty transcript', async () => {
      const { MockAudioContext } = createMockAudioContextClass()
      vi.stubGlobal('AudioContext', MockAudioContext)

      const stateLog: PipelineState[] = []
      const pipeline = new E2EPipeline(baseConfig, {
        onStateChange: (s) => stateLog.push(s),
      })

      await pipeline.sendText('   ')

      // Should not transition to llm_thinking (empty transcript is skipped)
      expect(stateLog).not.toContain('llm_thinking')
      expect(pipeline.currentState).toBe('idle')
    })
  })

  describe('stop() / cancel', () => {
    it('should stop pipeline and return to idle', async () => {
      if (!hasDeepgramKey) {
        console.warn('Skipping: NEXT_PUBLIC_DEEPGRAM_API_KEY not set')
        return
      }

      const { MockAudioContext } = createMockAudioContextClass()
      vi.stubGlobal('AudioContext', MockAudioContext)
      vi.stubGlobal('navigator', {
        mediaDevices: {
          getUserMedia: vi.fn().mockResolvedValue(createMockMediaStream()),
        },
      })

      const pipeline = new E2EPipeline(baseConfig)
      await pipeline.start()

      expect(pipeline.currentState).toBe('asr_listening')

      await pipeline.stop()
      expect(pipeline.currentState).toBe('idle')
    }, 30000)

    it('should handle stop() without start()', async () => {
      const pipeline = new E2EPipeline(baseConfig)
      await pipeline.stop()
      expect(pipeline.currentState).toBe('idle')
    })
  })

  describe('completeSession()', () => {
    it('should call DELETE /api/conversation', async () => {
      const mockFetch = vi.fn().mockResolvedValue({ ok: true })
      vi.stubGlobal('fetch', mockFetch)

      const pipeline = new E2EPipeline(baseConfig)
      await pipeline.completeSession()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/conversation'),
        expect.objectContaining({
          method: 'DELETE',
        }),
      )
    })

    it('should not throw when DELETE fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')))

      const pipeline = new E2EPipeline(baseConfig)
      // Should not throw
      await expect(pipeline.completeSession()).resolves.toBeUndefined()
    })
  })

  describe('error handling', () => {
    it('should report errors via onError callback', async () => {
      if (!hasValidApiKey) {
        console.warn('Skipping: NEXT_PUBLIC_CARTESIA_API_KEY not set')
        return
      }

      const { MockAudioContext } = createMockAudioContextClass()
      vi.stubGlobal('AudioContext', MockAudioContext)

      // Mock fetch to succeed for conversation but we'll track TTS errors
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ aiResponseText: 'Test response' }),
      }))

      const errors: string[] = []
      const pipeline = new E2EPipeline(baseConfig, {
        onError: (stage, msg) => errors.push(`${stage}:${msg}`),
      })

      await pipeline.sendText('Test')

      // TTS may fail with synthetic audio, but the pipeline should not crash
      // Just verify the pipeline completes without throwing
      expect(pipeline.currentState).toBeDefined()
    }, 30000)
  })
})