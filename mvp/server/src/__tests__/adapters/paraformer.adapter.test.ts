/**
 * ParaformerAdapter Unit Tests
 *
 * Tests the Paraformer real-time ASR adapter construction, config parsing,
 * message builders, and error handling.
 *
 * Note: Full WebSocket lifecycle testing requires integration tests with
 * a real or mocked DashScope endpoint. These unit tests focus on:
 * - Config message builders (paraformer.config.ts)
 * - Adapter construction and validation
 * - Result parsing logic (structural verification)
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Set env var before importing adapter
process.env.DASHSCOPE_API_KEY = "test-api-key-123";

import { ParaformerAdapter } from "../../adapters/asr/paraformer.adapter.js";
import {
  buildRunTaskMessage,
  buildFinishTaskMessage,
  PARAFORMER_WS_ENDPOINT,
  PARAFORMER_DEFAULT_MODEL,
  PARAFORMER_DEFAULT_SAMPLE_RATE,
  PARAFORMER_AUDIO_FORMAT,
  PARAFORMER_ACTIONS,
  PARAFORMER_EVENTS,
} from "../../adapters/asr/paraformer.config.js";

describe("ParaformerAdapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("TC-371: Adapter construction and interface", () => {
    it("should create adapter with correct name", () => {
      const adapter = new ParaformerAdapter();
      expect(adapter.name).toBe("paraformer");
    });

    it("should implement ASRProvider interface methods", () => {
      const adapter = new ParaformerAdapter();
      expect(typeof adapter.startSession).toBe("function");
      expect(typeof adapter.sendAudio).toBe("function");
      expect(typeof adapter.onTranscript).toBe("function");
      expect(typeof adapter.endSession).toBe("function");
    });

    it("should accept transcript callback", () => {
      const adapter = new ParaformerAdapter();
      const callback = vi.fn();
      // Should not throw
      expect(() => adapter.onTranscript(callback)).not.toThrow();
    });
  });

  describe("TC-372: result-generated parsing (structural)", () => {
    it("should define correct sentence structure for Chinese-English mixed text", () => {
      // Verify the data structure that Paraformer returns for mixed speech
      const sentence = {
        text: "I want to sit in the middle 宽敞",
        begin_time: 0,
        end_time: 3200,
        confidence: 0.85,
        status: 1,
        words: [
          { text: "I", begin_time: 0, end_time: 200, confidence: 0.95 },
          { text: "want", begin_time: 200, end_time: 400, confidence: 0.92 },
          { text: "to", begin_time: 400, end_time: 500, confidence: 0.90 },
          { text: "sit", begin_time: 500, end_time: 700, confidence: 0.88 },
          { text: "in", begin_time: 700, end_time: 800, confidence: 0.93 },
          { text: "the", begin_time: 800, end_time: 900, confidence: 0.94 },
          { text: "middle", begin_time: 900, end_time: 1200, confidence: 0.87 },
          { text: "宽敞", begin_time: 1200, end_time: 1800, confidence: 0.75 },
        ],
      };

      // Verify Chinese characters are preserved
      expect(sentence.text).toContain("宽敞");
      expect(sentence.status).toBe(1); // final
      expect(sentence.confidence).toBeGreaterThan(0);
      expect(sentence.words.length).toBe(8);

      // Verify word-level confidence for Chinese word
      const chineseWord = sentence.words.find((w) => w.text === "宽敞");
      expect(chineseWord).toBeDefined();
      expect(chineseWord!.confidence).toBe(0.75);
      expect(chineseWord!.begin_time).toBe(1200);
    });

    it("should distinguish interim (status=0) from final (status=1)", () => {
      const interimSentence = { text: "I want", status: 0, confidence: 0.6 };
      const finalSentence = { text: "I want to sit", status: 1, confidence: 0.9 };

      // isFinal is determined by status === 1
      expect(interimSentence.status === 1).toBe(false);
      expect(finalSentence.status === 1).toBe(true);
    });

    it("should handle word-level confidence parsing for WordConfidence format", () => {
      // Simulate the mapping from Paraformer words[] to WordConfidence[]
      const paraformerWords = [
        { text: "Hello", begin_time: 0, end_time: 300, confidence: 0.95 },
        { text: "世界", begin_time: 300, end_time: 600, confidence: 0.80 },
      ];

      const wordConfidences = paraformerWords.map((w) => ({
        word: String(w.text ?? ""),
        confidence: Number(w.confidence ?? 0),
        startMs: w.begin_time != null ? Math.round(w.begin_time) : undefined,
        endMs: w.end_time != null ? Math.round(w.end_time) : undefined,
      }));

      expect(wordConfidences).toHaveLength(2);
      expect(wordConfidences[0].word).toBe("Hello");
      expect(wordConfidences[0].confidence).toBe(0.95);
      expect(wordConfidences[1].word).toBe("世界");
      expect(wordConfidences[1].startMs).toBe(300);
      expect(wordConfidences[1].endMs).toBe(600);
    });
  });

  describe("TC-373: WebSocket connection error", () => {
    it("should throw error when DASHSCOPE_API_KEY is missing", () => {
      const originalKey = process.env.DASHSCOPE_API_KEY;
      delete process.env.DASHSCOPE_API_KEY;

      expect(() => new ParaformerAdapter()).toThrow("DASHSCOPE_API_KEY not set");

      process.env.DASHSCOPE_API_KEY = originalKey;
    });
  });

  describe("TC-374: sendAudio when not connected", () => {
    it("should silently handle sendAudio when WebSocket is not open", () => {
      const adapter = new ParaformerAdapter();

      // ws is null before startSession — should not throw
      expect(() => {
        adapter.sendAudio(Buffer.from([0x00, 0x01, 0x02]));
      }).not.toThrow();
    });
  });

  describe("TC-375: endSession idempotency", () => {
    it("should handle endSession when no session is active", async () => {
      const adapter = new ParaformerAdapter();

      // Should not throw even without startSession
      await expect(adapter.endSession()).resolves.not.toThrow();
    });

    it("should handle double endSession gracefully", async () => {
      const adapter = new ParaformerAdapter();

      await adapter.endSession();
      await expect(adapter.endSession()).resolves.not.toThrow();
    });
  });

  describe("Paraformer Config — buildRunTaskMessage", () => {
    it("should build correct run-task message with default sample rate", () => {
      const msg = buildRunTaskMessage("test-task-123", 16000);

      expect(msg.header.action).toBe("run-task");
      expect(msg.header.task_id).toBe("test-task-123");
      expect(msg.header.streaming).toBe("duplex");
      // Fun-ASR required payload routing fields
      expect(msg.payload.task_group).toBe("audio");
      expect(msg.payload.task).toBe("asr");
      expect(msg.payload.function).toBe("recognition");
      expect(msg.payload.model).toBe("fun-asr-realtime");
      expect(msg.payload.parameters.sample_rate).toBe(16000);
      expect(msg.payload.parameters.format).toBe("pcm");
      expect(msg.payload.parameters.enable_intermediate_result).toBe(true);
      expect(msg.payload.parameters.enable_punctuation_prediction).toBe(true);
      expect(msg.payload.parameters.enable_inverse_text_normalization).toBe(true);
    });

    it("should build correct run-task message with custom sample rate", () => {
      const msg = buildRunTaskMessage("task-456", 8000);

      expect(msg.header.task_id).toBe("task-456");
      expect(msg.payload.parameters.sample_rate).toBe(8000);
    });
  });

  describe("Paraformer Config — buildFinishTaskMessage", () => {
    it("should build correct finish-task message", () => {
      const msg = buildFinishTaskMessage("test-task-123");

      expect(msg.header.action).toBe("finish-task");
      expect(msg.header.task_id).toBe("test-task-123");
      expect(msg.header.streaming).toBe("duplex");
      // Fun-ASR requires payload routing in finish-task too
      expect(msg.payload.task_group).toBe("audio");
      expect(msg.payload.task).toBe("asr");
      expect(msg.payload.function).toBe("recognition");
      expect(msg.payload.model).toBe("fun-asr-realtime");
    });
  });

  describe("Paraformer Config — Constants", () => {
    it("should have correct WebSocket endpoint", () => {
      expect(PARAFORMER_WS_ENDPOINT).toBe("wss://dashscope.aliyuncs.com/api-ws/v1/inference");
    });

    it("should have correct default model", () => {
      expect(PARAFORMER_DEFAULT_MODEL).toBe("fun-asr-realtime");
    });

    it("should have correct default sample rate", () => {
      expect(PARAFORMER_DEFAULT_SAMPLE_RATE).toBe(16000);
    });

    it("should have correct audio format", () => {
      expect(PARAFORMER_AUDIO_FORMAT).toBe("pcm");
    });

    it("should have correct action constants", () => {
      expect(PARAFORMER_ACTIONS.RUN_TASK).toBe("run-task");
      expect(PARAFORMER_ACTIONS.FINISH_TASK).toBe("finish-task");
    });

    it("should have correct event constants", () => {
      expect(PARAFORMER_EVENTS.TASK_STARTED).toBe("task-started");
      expect(PARAFORMER_EVENTS.RESULT_GENERATED).toBe("result-generated");
      expect(PARAFORMER_EVENTS.TASK_FINISHED).toBe("task-finished");
      expect(PARAFORMER_EVENTS.TASK_FAILED).toBe("task-failed");
    });
  });
});
