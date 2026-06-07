/**
 * Mock Adapters for testing
 * ASR, TTS, and Pronunciation mocks
 */

import {
  ASRProvider,
  ASRConfig,
  ASRTranscript,
  TTSProvider,
  TTSConfig,
  PronunciationProvider,
  PronunciationConfig,
  PronunciationResult,
} from "../../adapters/types.js";

export class MockASRProvider implements ASRProvider {
  name = "mock-asr";
  private callback: ((t: ASRTranscript) => void) | null = null;

  async startSession(_config: ASRConfig): Promise<void> {}

  sendAudio(_chunk: Buffer): void {
    // Simulate ASR producing a transcript after receiving audio
    if (this.callback) {
      this.callback({
        text: "I went to the store yesterday",
        isFinal: true,
        confidence: 0.95,
        timestamp: Date.now(),
      });
    }
  }

  onTranscript(callback: (transcript: ASRTranscript) => void): void {
    this.callback = callback;
  }

  async endSession(): Promise<void> {}

  /** Manually trigger a transcript (for testing) */
  emitTranscript(text: string, isFinal = true): void {
    if (this.callback) {
      this.callback({ text, isFinal, confidence: 0.9, timestamp: Date.now() });
    }
  }
}

export class MockTTSProvider implements TTSProvider {
  name = "mock-tts";
  public synthesizedTexts: string[] = [];

  async synthesize(text: string, _config: TTSConfig): Promise<Buffer> {
    this.synthesizedTexts.push(text);
    return Buffer.alloc(1024); // Fake audio buffer
  }

  async *stream(text: string, _config: TTSConfig): AsyncGenerator<Buffer> {
    this.synthesizedTexts.push(text);
    yield Buffer.alloc(512);
    yield Buffer.alloc(512);
  }
}

export class MockPronunciationProvider implements PronunciationProvider {
  name = "mock-pronunciation";

  async evaluate(
    _audio: Buffer,
    _config: PronunciationConfig
  ): Promise<PronunciationResult> {
    return {
      scores: {
        accuracy: 85,
        fluency: 78,
        completeness: 92,
        prosody: 80,
        overall: 84,
      },
      phonemeErrors: [
        {
          phoneme: "θ",
          expected: "θ",
          actual: "s",
          confidence: 0.6,
          position: 3,
        },
      ],
      duration: 2.5,
    };
  }
}
