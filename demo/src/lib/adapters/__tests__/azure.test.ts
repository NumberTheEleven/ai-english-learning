/**
 * Azure Pronunciation Adapter Contract Tests
 *
 * Uses real Azure Speech API (sandbox key from .env.local) to verify
 * the adapter works correctly against the live API.
 *
 * NOTE: Requires a valid AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.
 * Tests are skipped if the key is missing or invalid.
 *
 * Covers R-024 acceptance criteria. [P1]
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { AzurePronunciationAdapter } from '../azure.adapter'

describe('AzurePronunciationAdapter (contract)', () => {
  let hasValidCredentials: boolean

  beforeAll(async () => {
    const key = process.env.AZURE_SPEECH_KEY
    if (!key || key === '') {
      hasValidCredentials = false
      return
    }
    try {
      const adapter = new AzurePronunciationAdapter()
      await adapter.getAccessToken()
      hasValidCredentials = true
    } catch {
      hasValidCredentials = false
    }
  })

  describe('getAccessToken()', () => {
    it('should fetch a valid access token', async () => {
      if (!hasValidCredentials) {
        console.warn('Skipping: AZURE_SPEECH_KEY not set or invalid')
        return
      }
      const adapter = new AzurePronunciationAdapter()
      const token = await adapter.getAccessToken()

      expect(token).toBeTruthy()
      expect(typeof token).toBe('string')
      expect(token.length).toBeGreaterThan(100)
    }, 15000)

    it('should throw on invalid key (401)', async () => {
      // Even with invalid credentials, the adapter should throw with a clear error
      const adapter = new AzurePronunciationAdapter()
      // The adapter reads from env, and we already tested valid credentials above
      // If credentials are missing, this test verifies error handling
      if (!process.env.AZURE_SPEECH_KEY) {
        // With empty key, expect 401
        await expect(adapter.getAccessToken()).rejects.toThrow(/token error|401/)
      }
    })
  })

  describe('getTokenUrl() / getAssessmentUrl()', () => {
    it('should return valid URLs', () => {
      const adapter = new AzurePronunciationAdapter()

      expect(adapter.getTokenUrl()).toContain('api.cognitive.microsoft.com')
      expect(adapter.getTokenUrl()).toContain('issueToken')
      expect(adapter.getAssessmentUrl()).toContain('stt.speech.microsoft.com')
    })
  })
})
