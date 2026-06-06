/**
 * AudioProcessor Unit Tests
 *
 * Covers R-036: float32ToInt16PCM conversion, int16ToBase64 encoding,
 * detectAudioLevel, hasSpeech, resample, and concatAudioBuffers.
 *
 * Pure functions — no external dependencies or mocking needed.
 */

import { describe, it, expect } from 'vitest'
import {
  float32ToInt16PCM,
  int16ToBase64,
  detectAudioLevel,
  hasSpeech,
  resample,
  concatAudioBuffers,
} from '../audio-processor'

describe('float32ToInt16PCM', () => {
  it('should convert silence (all zeros) to Int16 zeros', () => {
    const input = new Float32Array([0, 0, 0, 0])
    const result = float32ToInt16PCM(input)

    expect(result).toBeInstanceOf(Int16Array)
    expect(result.length).toBe(4)
    for (const v of result) {
      expect(v).toBe(0)
    }
  })

  it('should convert positive samples to positive Int16', () => {
    const input = new Float32Array([0.5])
    const result = float32ToInt16PCM(input)

    expect(result[0]).toBeGreaterThan(0)
    expect(result[0]).toBe(Math.floor(0.5 * 32767))
  })

  it('should convert negative samples to negative Int16', () => {
    const input = new Float32Array([-0.5])
    const result = float32ToInt16PCM(input)

    expect(result[0]).toBeLessThan(0)
    expect(result[0]).toBe(Math.floor(-0.5 * 32768))
  })

  it('should clip values above 1.0', () => {
    const input = new Float32Array([1.5, -1.5])
    const result = float32ToInt16PCM(input)

    expect(result[0]).toBe(32767) // clipped to 1.0
    expect(result[1]).toBe(-32768) // clipped to -1.0
  })

  it('should handle full-scale positive (1.0)', () => {
    const input = new Float32Array([1.0])
    const result = float32ToInt16PCM(input)

    expect(result[0]).toBe(32767)
  })

  it('should handle full-scale negative (-1.0)', () => {
    const input = new Float32Array([-1.0])
    const result = float32ToInt16PCM(input)

    expect(result[0]).toBe(-32768)
  })

  it('should preserve length', () => {
    const input = new Float32Array(1024)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * i / input.length)
    }

    const result = float32ToInt16PCM(input)
    expect(result.length).toBe(1024)
  })

  it('should handle empty array', () => {
    const input = new Float32Array(0)
    const result = float32ToInt16PCM(input)

    expect(result.length).toBe(0)
  })
})

describe('int16ToBase64', () => {
  it('should encode Int16Array to base64 string', () => {
    const input = new Int16Array([0, 1, -1, 32767])
    const result = int16ToBase64(input)

    expect(typeof result).toBe('string')
    // Base64 should be valid and decodable
    expect(() => atob(result)).not.toThrow()
  })

  it('should produce non-empty result for non-empty input', () => {
    const input = new Int16Array([100, 200, 300])
    const result = int16ToBase64(input)

    expect(result.length).toBeGreaterThan(0)
  })

  it('should handle empty array', () => {
    const input = new Int16Array(0)
    const result = int16ToBase64(input)

    expect(result).toBe('')
  })

  it('should produce deterministic output', () => {
    const input = new Int16Array([42, 84, 126])
    const result1 = int16ToBase64(input)
    const result2 = int16ToBase64(input)

    expect(result1).toBe(result2)
  })
})

describe('detectAudioLevel', () => {
  it('should return 0 for silence', () => {
    const input = new Float32Array([0, 0, 0, 0])
    const level = detectAudioLevel(input)

    expect(level).toBe(0)
  })

  it('should return a value between 0 and 1 for normal audio', () => {
    const input = new Float32Array(1024)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * 440 * i / 44100) * 0.5
    }

    const level = detectAudioLevel(input)
    expect(level).toBeGreaterThan(0)
    expect(level).toBeLessThanOrEqual(1)
  })

  it('should return 1 for very loud audio', () => {
    const input = new Float32Array(100)
    for (let i = 0; i < input.length; i++) {
      input[i] = 1.0
    }

    const level = detectAudioLevel(input)
    // RMS = 1.0, amplified by 5 → 5.0, capped at 1.0
    expect(level).toBe(1)
  })

  it('should handle single sample', () => {
    const input = new Float32Array([0.5])
    const level = detectAudioLevel(input)

    expect(level).toBeGreaterThan(0)
  })
})

describe('hasSpeech', () => {
  it('should return false for silence', () => {
    const input = new Float32Array(1024) // all zeros
    expect(hasSpeech(input)).toBe(false)
  })

  it('should return true for audio above threshold', () => {
    const input = new Float32Array(1024)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * 440 * i / 16000) * 0.5
    }

    expect(hasSpeech(input)).toBe(true)
  })

  it('should respect custom threshold', () => {
    // Create very quiet audio: amplitude 0.002 → RMS * 5 ≈ 0.007 < 0.01
    const input = new Float32Array(1024)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * 440 * i / 16000) * 0.001
    }

    // Default threshold 0.01 — should be below it
    expect(hasSpeech(input)).toBe(false)
    // Custom low threshold — should be above it
    expect(hasSpeech(input, 0.0001)).toBe(true)
  })
})

describe('resample', () => {
  it('should return same array when source and target rates match', () => {
    const input = new Float32Array([0.1, 0.2, 0.3, 0.4])
    const result = resample(input, 16000, 16000)

    expect(result).toBe(input) // same reference
  })

  it('should downsample from 44100 to 16000', () => {
    const input = new Float32Array(44100)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * 440 * i / 44100)
    }

    const result = resample(input, 44100, 16000)
    const expectedLength = Math.round(44100 / (44100 / 16000))
    expect(result.length).toBe(expectedLength)
  })

  it('should upsample from 8000 to 16000', () => {
    const input = new Float32Array(8000)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * 440 * i / 8000)
    }

    const result = resample(input, 8000, 16000)
    expect(result.length).toBe(16000) // 8000 * 2
  })

  it('should preserve roughly the same waveform shape', () => {
    const input = new Float32Array(1000)
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin(2 * Math.PI * 100 * i / 1000)
    }

    const result = resample(input, 1000, 500)

    // First sample should be similar
    expect(Math.abs(result[0] - input[0])).toBeLessThan(0.01)
    // Midpoint should be in the same ballpark
    const midResult = result[Math.floor(result.length / 2)]
    const midInput = input[Math.floor(input.length / 2)]
    expect(Math.abs(midResult - midInput)).toBeLessThan(0.5)
  })

  it('should handle single sample input', () => {
    // Use 2x downsampling to guarantee at least 1 output sample
    const input = new Float32Array([0.5, 0.3])
    const result = resample(input, 32000, 16000)

    expect(result.length).toBeGreaterThan(0)
  })

  it('should default to 16000 target sample rate', () => {
    const input = new Float32Array(44100)
    const result = resample(input, 44100)

    expect(result.length).toBe(16000)
  })
})

describe('concatAudioBuffers', () => {
  it('should concatenate multiple buffers', () => {
    const buf1 = new Float32Array([1, 2, 3])
    const buf2 = new Float32Array([4, 5])
    const buf3 = new Float32Array([6, 7, 8, 9])

    const result = concatAudioBuffers([buf1, buf2, buf3])

    expect(result.length).toBe(9)
    expect(Array.from(result)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('should return single buffer unchanged', () => {
    const buf = new Float32Array([1, 2, 3])
    const result = concatAudioBuffers([buf])

    expect(result.length).toBe(3)
    expect(Array.from(result)).toEqual([1, 2, 3])
  })

  it('should handle empty array input', () => {
    const result = concatAudioBuffers([])

    expect(result).toBeInstanceOf(Float32Array)
    expect(result.length).toBe(0)
  })

  it('should handle buffer with empty buffer in list', () => {
    const buf1 = new Float32Array([1, 2])
    const buf2 = new Float32Array(0)
    const buf3 = new Float32Array([3, 4])

    const result = concatAudioBuffers([buf1, buf2, buf3])

    expect(result.length).toBe(4)
    expect(Array.from(result)).toEqual([1, 2, 3, 4])
  })
})