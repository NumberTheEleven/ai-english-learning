import { describe, it, expect } from "vitest";
import {
  computeOverall,
  createAbilityScore,
  defaultTextModeScores,
  grammarScoreFromErrors,
  vocabularyScoreFromDiversity,
} from "./scoring.js";
import type { DimensionScores, AbilityScore } from "./scoring.js";

// TC-323: AbilityScore data model validation
describe("AbilityScore data model", () => {
  it("should create valid AbilityScore with all fields in range", () => {
    const scores: DimensionScores = {
      grammar: 500,
      vocabulary: 400,
      pronunciation: 350,
      fluency: 300,
    };
    const result = createAbilityScore(scores, 0.8, 10);

    expect(result).toBeDefined();
    expect(typeof result.overall).toBe("number");
    expect(typeof result.grammar).toBe("number");
    expect(typeof result.vocabulary).toBe("number");
    expect(typeof result.pronunciation).toBe("number");
    expect(typeof result.fluency).toBe("number");
    expect(typeof result.cefrLevel).toBe("string");
    expect(typeof result.confidence).toBe("number");
    expect(typeof result.assessedAt).toBe("number");
    expect(typeof result.rounds).toBe("number");

    // All scores should be in 0-1000 range
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(1000);
    expect(result.grammar).toBeGreaterThanOrEqual(0);
    expect(result.grammar).toBeLessThanOrEqual(1000);
    expect(result.vocabulary).toBeGreaterThanOrEqual(0);
    expect(result.vocabulary).toBeLessThanOrEqual(1000);
  });

  it("should clamp scores to 0-1000", () => {
    const scores: DimensionScores = {
      grammar: -100,
      vocabulary: 1500,
      pronunciation: 500,
      fluency: 500,
    };
    const result = createAbilityScore(scores, 0.5, 5);

    expect(result.grammar).toBe(0);
    expect(result.vocabulary).toBe(1000);
  });

  it("should include correct metadata", () => {
    const before = Date.now();
    const result = createAbilityScore(
      { grammar: 400, vocabulary: 400, pronunciation: 400, fluency: 400 },
      0.9,
      8,
    );

    expect(result.confidence).toBe(0.9);
    expect(result.rounds).toBe(8);
    expect(result.assessedAt).toBeGreaterThanOrEqual(before);
  });
});

// TC-324: 4-dimension weighted scoring
describe("computeOverall (4-dimension weighted)", () => {
  it("should compute weighted score correctly", () => {
    // grammar=500, vocab=400, pron=300, fluency=600
    // Expected: 500×0.3 + 400×0.25 + 300×0.25 + 600×0.2
    // = 150 + 100 + 75 + 120 = 445
    const scores: DimensionScores = {
      grammar: 500,
      vocabulary: 400,
      pronunciation: 300,
      fluency: 600,
    };
    expect(computeOverall(scores)).toBe(445);
  });

  it("should return 0 for all zeros", () => {
    expect(computeOverall({ grammar: 0, vocabulary: 0, pronunciation: 0, fluency: 0 })).toBe(0);
  });

  it("should clamp to 1000 max", () => {
    expect(
      computeOverall({ grammar: 1000, vocabulary: 1000, pronunciation: 1000, fluency: 1000 }),
    ).toBe(1000);
  });

  it("should handle fractional inputs", () => {
    // 150.7*0.3 + 200.3*0.25 + 100.6*0.25 + 400.2*0.2
    // = 45.21 + 50.075 + 25.15 + 80.04 = 200.475 → round to 200
    expect(
      computeOverall({
        grammar: 150.7,
        vocabulary: 200.3,
        pronunciation: 100.6,
        fluency: 400.2,
      }),
    ).toBe(200);
  });
});

describe("defaultTextModeScores", () => {
  it("sets pronunciation and fluency to 300 default", () => {
    const result = defaultTextModeScores(500, 400);
    expect(result.pronunciation).toBe(300);
    expect(result.fluency).toBe(300);
    expect(result.grammar).toBe(500);
    expect(result.vocabulary).toBe(400);
  });

  it("clamps input values", () => {
    const result = defaultTextModeScores(-50, 2000);
    expect(result.grammar).toBe(0);
    expect(result.vocabulary).toBe(1000);
  });
});

describe("grammarScoreFromErrors", () => {
  it("returns 900 for no errors", () => {
    expect(grammarScoreFromErrors(0, 20)).toBe(900);
  });

  it("returns 300 for empty text", () => {
    expect(grammarScoreFromErrors(3, 0)).toBe(300);
  });

  it("returns 150 for high error rate", () => {
    expect(grammarScoreFromErrors(5, 15)).toBe(150);
  });
});

describe("vocabularyScoreFromDiversity", () => {
  it("returns 800 for high diversity", () => {
    expect(vocabularyScoreFromDiversity(18, 20)).toBe(800);
  });

  it("returns 300 for short text", () => {
    expect(vocabularyScoreFromDiversity(2, 2)).toBe(300);
  });

  it("returns 150 for low diversity", () => {
    expect(vocabularyScoreFromDiversity(3, 10)).toBe(150);
  });
});
