/**
 * Mock Pronunciation Adapter for Benchmarking
 *
 * Implements PronunciationProvider with preset scoring modes
 * so benchmarks can run without an external pronunciation API.
 */

import type {
  PronunciationProvider,
  PronunciationConfig,
  PronunciationResult,
  PronunciationScores,
} from "../../mvp/server/src/adapters/types.js";
import type { MainLineState, StateUpdate } from "../../mvp/server/src/agents/state.js";

// ── Preset Score Tables ────────────────────────────────────────────────────

interface ModeConfig {
  accuracy: number;
  fluency: number;
  completeness: number;
  prosody: number;
  overall: number;
}

const MODE_SCORES: Record<MockMode, ModeConfig> = {
  high:    { accuracy: 92, fluency: 90, completeness: 95, prosody: 88, overall: 91 },
  medium:  { accuracy: 72, fluency: 75, completeness: 70, prosody: 68, overall: 73 },
  low:     { accuracy: 45, fluency: 50, completeness: 42, prosody: 40, overall: 48 },
};

type MockMode = "high" | "medium" | "low";

const DEFAULT_MODE: MockMode = "medium";
const FIXED_DURATION = 2.5; // seconds

// ── Mock Provider ──────────────────────────────────────────────────────────

export class MockPronunciationProvider implements PronunciationProvider {
  readonly name = "mock-pronunciation";

  private mode: MockMode;

  constructor(mode: MockMode = DEFAULT_MODE) {
    this.mode = mode;
  }

  async evaluate(
    _audioBuffer: Buffer,
    _config: PronunciationConfig,
  ): Promise<PronunciationResult> {
    const baseScores = MODE_SCORES[this.mode];
    // Add tiny random jitter so successive calls don't look byte-identical
    const jitter = () => Math.round((Math.random() - 0.5) * 4); // ±2 range

    const scores: PronunciationScores = {
      accuracy:     clamp(baseScores.accuracy + jitter(), 0, 100),
      fluency:      clamp(baseScores.fluency + jitter(), 0, 100),
      completeness: clamp(baseScores.completeness + jitter(), 0, 100),
      prosody:      clamp(baseScores.prosody + jitter(), 0, 100),
      overall:      clamp(baseScores.overall + jitter(), 0, 100),
    };

    return {
      scores,
      phonemeErrors: [],
      duration: FIXED_DURATION,
    };
  }
}

// ── Helper: Create Evaluation Node Function ───────────────────────────────

/**
 * Produces a LangGraph-compatible node function that uses the mock
 * pronunciation adapter instead of the real provider factory.
 *
 * Signature matches `pronunciationEvaluatorNode`:
 *   (state: MainLineState) => Promise<StateUpdate>
 */
export function createMockPronunciationEvaluator(
  mode: MockMode = DEFAULT_MODE,
): (state: MainLineState) => Promise<StateUpdate> {
  const provider = new MockPronunciationProvider(mode);

  return async (state: MainLineState): Promise<StateUpdate> => {
    // Guard: same early-exit as the real node when no audio/text available
    if (!state.audioBuffer || !state.transcriptText) {
      return {
        pronunciationEvaluation: null,
        pipelineError: null,
      };
    }

    const result = await provider.evaluate(state.audioBuffer, {
      language: "en-US",
      referenceText: state.transcriptText,
    });

    return {
      pronunciationEvaluation: {
        scores: result.scores,
        phonemeErrors: result.phonemeErrors,
        duration: result.duration,
      },
      pipelineError: null,
    };
  };
}

// ── Utils ──────────────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
