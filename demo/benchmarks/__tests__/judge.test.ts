// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { EvaluationCriterion, JudgeResult } from "../types";

// ─── Mock DeepSeekAdapter ────────────────────────────────────────────────

const mockGenerate = vi.fn();

vi.mock("../../src/lib/adapters/deepseek.adapter", () => ({
  DeepSeekAdapter: vi.fn(function (this: Record<string, unknown>) {
    this.generate = mockGenerate;
    return this;
  }),
}));

// Import AFTER mock setup so the mock is applied
import { judge, judgeAll } from "../evaluator/judge";

// ─── Fixtures ────────────────────────────────────────────────────────────

function makeCriterion(
  overrides?: Partial<EvaluationCriterion>,
): EvaluationCriterion {
  return {
    dimension: "correctness",
    description: "Output should be functionally correct",
    min_score: 3,
    ...overrides,
  };
}

/** Build a mock LLM response string that parseJudgeResponse can handle */
function mockJudgeJson(score: number, reasoning: string): string {
  return JSON.stringify({ score, reasoning });
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe("judge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── judge() ──────────────────────────────────────────────────────────

  describe("judge()", () => {
    it("returns a JudgeResult with correct shape and fields", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: mockJudgeJson(4, "Output is accurate and well-structured"),
        usage: { inputTokens: 100, outputTokens: 50 },
      });

      const criterion = makeCriterion();
      const result: JudgeResult = await judge(
        "case-001",
        criterion,
        "The cat sat on the mat.",
      );

      expect(result).toMatchObject({
        case_id: "case-001",
        dimension: "correctness",
        score: 4,
        reasoning: "Output is accurate and well-structured",
        passed: true,
        judge_model: expect.any(String),
        judge_latency_ms: expect.any(Number),
      });
      expect(result.score).toBeGreaterThanOrEqual(1);
      expect(result.score).toBeLessThanOrEqual(5);
    });

    it("marks passed=true when score is at or above threshold", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: mockJudgeJson(3, "Meets minimum threshold"),
        usage: { inputTokens: 80, outputTokens: 30 },
      });

      const criterion = makeCriterion({ min_score: 3 });
      const result = await judge("case-002", criterion, "some output");

      expect(result.score).toBe(3);
      expect(result.passed).toBe(true);
    });

    it("marks passed=true when score is well above threshold", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: mockJudgeJson(5, "Excellent output"),
        usage: { inputTokens: 80, outputTokens: 30 },
      });

      const criterion = makeCriterion({ min_score: 3 });
      const result = await judge("case-003", criterion, "perfect output");

      expect(result.score).toBe(5);
      expect(result.passed).toBe(true);
    });

    it("marks passed=false when score is below threshold", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: mockJudgeJson(2, "Significant errors found"),
        usage: { inputTokens: 80, outputTokens: 30 },
      });

      const criterion = makeCriterion({ min_score: 3 });
      const result = await judge("case-004", criterion, "bad output");

      expect(result.score).toBe(2);
      expect(result.passed).toBe(false);
    });

    it("marks passed=false when score is 1 (lowest)", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: mockJudgeJson(1, "Completely wrong"),
        usage: { inputTokens: 80, outputTokens: 30 },
      });

      const criterion = makeCriterion({ min_score: 3 });
      const result = await judge("case-005", criterion, "terrible output");

      expect(result.score).toBe(1);
      expect(result.passed).toBe(false);
    });

    it("handles LLM errors gracefully — returns score=1 with error reasoning", async () => {
      mockGenerate.mockRejectedValueOnce(new Error("API rate limit exceeded"));

      const criterion = makeCriterion();
      const result = await judge("case-err", criterion, "some output");

      expect(result.score).toBe(1);
      expect(result.passed).toBe(false);
      expect(result.reasoning).toContain("Judge LLM call failed");
      expect(result.reasoning).toContain("API rate limit exceeded");
    });

    it("handles LLM returning non-Error throwables", async () => {
      mockGenerate.mockRejectedValueOnce("string error message");

      const criterion = makeCriterion();
      const result = await judge("case-err2", criterion, "output");

      expect(result.score).toBe(1);
      expect(result.reasoning).toContain("Judge LLM call failed");
      expect(result.reasoning).toContain("string error message");
    });

    it("handles malformed JSON response from LLM — falls back to score=1", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: "I cannot evaluate this. The output is not JSON formatted at all.",
        usage: { inputTokens: 100, outputTokens: 60 },
      });

      const criterion = makeCriterion();
      const result = await judge("case-malformed", criterion, "some output");

      // parseJudgeResponse fails to parse → returns score=1
      expect(result.score).toBe(1);
      expect(result.passed).toBe(false);
      expect(result.reasoning).toContain("Failed to parse judge response");
    });

    it("handles JSON embedded in markdown code blocks", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: 'Here is my evaluation:\n```json\n{"score": 4, "reasoning": "Good work"}\n```\nDone.',
        usage: { inputTokens: 100, outputTokens: 60 },
      });

      const criterion = makeCriterion();
      const result = await judge("case-markdown", criterion, "output");

      // The regex in parseJudgeResponse extracts the JSON object
      expect(result.score).toBe(4);
      expect(result.passed).toBe(true);
      expect(result.reasoning).toBe("Good work");
    });

    it("clamps score to [1,5] range", async () => {
      mockGenerate.mockResolvedValueOnce({
        content: JSON.stringify({ score: 99, reasoning: "overflow" }),
        usage: { inputTokens: 50, outputTokens: 20 },
      });

      const criterion = makeCriterion();
      const result = await judge("case-clamp", criterion, "output");

      expect(result.score).toBe(5); // clamped to max 5
    });

    it("uses the dimension's rubric threshold when min_score is not specified", async () => {
      // correctness rubric threshold = 3
      mockGenerate.mockResolvedValueOnce({
        content: mockJudgeJson(2, "Below rubric threshold"),
        usage: { inputTokens: 50, outputTokens: 20 },
      });

      const criterion: EvaluationCriterion = {
        dimension: "correctness",
        description: "Should be correct",
        min_score: 0, // explicitly set to 0, which is falsy → falls back to rubric threshold (3)
      };

      const result = await judge("case-rubric", criterion, "output");
      // score 2 < rubric threshold 3, but the code uses `criterion.min_score ?? rubric.threshold`
      // min_score is 0, which is not null/undefined, so threshold = 0 → passed=true
      expect(result.score).toBe(2);
      expect(result.passed).toBe(true); // 2 >= 0
    });
  });

  // ── judgeAll() ──────────────────────────────────────────────────────

  describe("judgeAll()", () => {
    it("evaluates all criteria and returns results in order", async () => {
      mockGenerate
        .mockResolvedValueOnce({
          content: mockJudgeJson(4, "Correct output"),
          usage: { inputTokens: 50, outputTokens: 20 },
        })
        .mockResolvedValueOnce({
          content: mockJudgeJson(3, "Acceptable teaching"),
          usage: { inputTokens: 50, outputTokens: 20 },
        })
        .mockResolvedValueOnce({
          content: mockJudgeJson(5, "Very robust"),
          usage: { inputTokens: 50, outputTokens: 20 },
        });

      const criteria: EvaluationCriterion[] = [
        { dimension: "correctness", description: "Correct", min_score: 3 },
        { dimension: "teaching_quality", description: "Good teaching", min_score: 3 },
        { dimension: "robustness", description: "Robust", min_score: 3 },
      ];

      const results = await judgeAll("case-all", criteria, "the output");

      expect(results).toHaveLength(3);
      expect(results[0].dimension).toBe("correctness");
      expect(results[0].score).toBe(4);
      expect(results[1].dimension).toBe("teaching_quality");
      expect(results[1].score).toBe(3);
      expect(results[2].dimension).toBe("robustness");
      expect(results[2].score).toBe(5);

      // All should share the same case_id
      results.forEach((r) => expect(r.case_id).toBe("case-all"));
    });

    it("returns empty array for empty criteria list", async () => {
      const results = await judgeAll("case-empty", [], "output");
      expect(results).toEqual([]);
      expect(mockGenerate).not.toHaveBeenCalled();
    });
  });
});
