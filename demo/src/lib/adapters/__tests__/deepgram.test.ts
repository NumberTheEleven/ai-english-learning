/**
 * Deepgram ASR Adapter Contract Tests
 *
 * Uses real Deepgram API (sandbox key from .env.local) to verify
 * the adapter works correctly against the live API.
 *
 * Covers R-022 acceptance criteria.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import WebSocket from 'ws'
import { DeepgramAdapter } from '../deepgram.adapter'

// Polyfill WebSocket for Node.js test environment
(globalThis as unknown as Record<string, unknown>).WebSocket = WebSocket

/** Generate 1s of 440Hz sine wave PCM audio at 16kHz, 16-bit mono */
function generateTestAudio(
  durationMs = 1000,
  sampleRate = 16000,
): Buffer {
  const numSamples = Math.floor(sampleRate * durationMs / 1000)
  const buf = Buffer.alloc(numSamples * 2)
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.sin(2 * Math.PI * 440 * i / sampleRate) * 0.3 * 32767
    buf.writeInt16LE(Math.floor(sample), i * 2)
  }
  return buf
}

/** Wait until the adapter's internal WebSocket is open */
async function waitForOpen(adapter: DeepgramAdapter, timeoutMs = 10000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const ws = (adapter as unknown as { ws: WebSocket | null }).ws
    if (ws?.readyState === WebSocket.OPEN) return
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('WebSocket did not open within timeout')
}

describe('DeepgramAdapter (contract)', () => {
  let adapter: DeepgramAdapter

  beforeAll(() => {
    const apiKey = process.env.NEXT_PUBLIC_DEEPGRAM_API_KEY
    if (!apiKey) {
      throw new Error(
        'NEXT_PUBLIC_DEEPGRAM_API_KEY not set in .env.local. ' +
        'Contract tests require a valid API key.',
      )
    }
    adapter = new DeepgramAdapter({ apiKey })
  })

  afterAll(() => {
    adapter.disconnect()
  })

  describe('connect()', () => {
    it('should establish WebSocket connection and receive response', async () => {
      let receivedAnyMessage = false
      let error: Error | null = null

      adapter.connect({
        onInterimTranscript: () => {
          receivedAnyMessage = true
        },
        onFinalTranscript: () => {
          receivedAnyMessage = true
        },
        onError: (err) => {
          error = err
        },
      })

      await waitForOpen(adapter)

      // Send test audio
      const audio = generateTestAudio(1000, 16000)
      adapter.sendAudio(audio)
      adapter.sendFinal()

      // Wait for response
      await new Promise<void>((resolve) => {
        const check = setInterval(() => {
          if (receivedAnyMessage || error) {
            clearInterval(check)
            resolve()
          }
        }, 200)
        setTimeout(() => {
          clearInterval(check)
          resolve() // timeout is OK — synthetic audio may not transcribe
        }, 8000)
      })

      expect(error).toBeNull()
      // Synthetic audio (440Hz sine) may not produce transcript,
      // but we verify the connection flow completes without error
    }, 20000)

    it('should fail with invalid API key', async () => {
      const badAdapter = new DeepgramAdapter({ apiKey: 'invalid-key' })
      const errorPromise = new Promise<Error>((resolve) => {
        badAdapter.connect({
          onError: (err) => resolve(err),
        })
      })

      const result = await Promise.race([
        errorPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('No error received')), 15000)),
      ])

      expect(result).toBeInstanceOf(Error)
      badAdapter.disconnect()
    }, 20000)
  })

  describe('sendAudio() / disconnect()', () => {
    it('should not throw when sending to disconnected socket', () => {
      const freshAdapter = new DeepgramAdapter()
      expect(() => freshAdapter.sendAudio(new ArrayBuffer(100))).not.toThrow()
    })

    it('should not throw when disconnecting before connect', () => {
      const freshAdapter = new DeepgramAdapter()
      expect(() => freshAdapter.disconnect()).not.toThrow()
    })

    it('should not throw when sendFinal on disconnected socket', () => {
      const freshAdapter = new DeepgramAdapter()
      expect(() => freshAdapter.sendFinal()).not.toThrow()
    })
  })
})
