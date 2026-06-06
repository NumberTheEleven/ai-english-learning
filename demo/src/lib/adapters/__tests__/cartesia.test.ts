/**
 * Cartesia TTS Adapter Contract Tests
 *
 * Uses real Cartesia API (sandbox key from .env.local) to verify
 * the adapter works correctly against the live API.
 *
 * Covers R-021 acceptance criteria.
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { CartesiaAdapter } from '../cartesia.adapter'

const TEST_TEXT = 'Hello, this is a test of the text to speech system.'
const LONG_TEST_TEXT = 'The quick brown fox jumps over the lazy dog. ' +
  'This is a longer text to test streaming capabilities of the Cartesia API.'

describe('CartesiaAdapter (contract)', () => {
  let adapter: CartesiaAdapter

  beforeAll(() => {
    const apiKey = process.env.NEXT_PUBLIC_CARTESIA_API_KEY
    if (!apiKey) {
      throw new Error(
        'NEXT_PUBLIC_CARTESIA_API_KEY not set in .env.local. ' +
        'Contract tests require a valid API key.',
      )
    }
    adapter = new CartesiaAdapter({ apiKey })
  })

  describe('synthesize()', () => {
    it('should return 200 + valid PCM audio data for normal text', async () => {
      const result = await adapter.synthesize(TEST_TEXT)

      expect(result.audioData).toBeInstanceOf(ArrayBuffer)
      expect(result.audioData.byteLength).toBeGreaterThan(0)
      expect(result.duration).toBeGreaterThan(0)
      expect(result.duration).toBeLessThan(30) // shouldn't take 30s for short text
      expect(result.format).toBe('pcm_s16le')
    })

    it('should return audio for longer text', async () => {
      const result = await adapter.synthesize(LONG_TEST_TEXT)

      expect(result.audioData).toBeInstanceOf(ArrayBuffer)
      expect(result.audioData.byteLength).toBeGreaterThan(0)
    }, 15000)

    it('should handle empty text boundary case', async () => {
      // Empty string — Cartesia may reject or return empty audio
      await expect(adapter.synthesize('')).rejects.toThrow()
    })

    it('should throw on invalid API key', async () => {
      const badAdapter = new CartesiaAdapter({ apiKey: 'invalid-key' })
      await expect(badAdapter.synthesize('Hello')).rejects.toThrow()
    })
  })

  describe('stream()', () => {
    it('should return 200 + multiple chunks for streaming', async () => {
      const chunks: ArrayBuffer[] = []
      for await (const chunk of adapter.stream(TEST_TEXT)) {
        chunks.push(chunk)
      }

      expect(chunks.length).toBeGreaterThan(0)
      const totalBytes = chunks.reduce((sum, c) => sum + c.byteLength, 0)
      expect(totalBytes).toBeGreaterThan(0)
    }, 15000)

    it('should yield valid PCM data chunks', async () => {
      let chunkCount = 0
      let totalBytes = 0
      for await (const chunk of adapter.stream(TEST_TEXT)) {
        // Validate chunk is usable audio data
        expect(chunk).toBeTruthy()
        const bytes = chunk instanceof ArrayBuffer
          ? new Uint8Array(chunk)
          : chunk instanceof Uint8Array
            ? chunk
            : new Uint8Array(chunk as ArrayBuffer)
        totalBytes += bytes.byteLength
        chunkCount++
      }
      expect(chunkCount).toBeGreaterThan(0)
      // Total PCM data should be even-length (s16le = 2 bytes/sample)
      expect(totalBytes % 2).toBe(0)
    }, 15000)

    it('should throw on invalid API key for stream', async () => {
      const badAdapter = new CartesiaAdapter({ apiKey: 'invalid-key' })
      const stream = badAdapter.stream('Hello')
      await expect(stream.next()).rejects.toThrow()
    })
  })

  describe('cancel()', () => {
    it('should not throw when called before any request', () => {
      const freshAdapter = new CartesiaAdapter()
      expect(() => freshAdapter.cancel()).not.toThrow()
    })
  })
})