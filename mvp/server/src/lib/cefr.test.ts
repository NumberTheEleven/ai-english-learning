import { describe, it, expect } from "vitest";
import { scoreToCefr, cefrToScoreRange, cefrToMidScore, scoreToDifficulty, difficultyToScore } from "./cefr.js";
import type { CefrLevel } from "./cefr.js";

// TC-335: CEFR mapping — scoreToCefr
describe("scoreToCefr", () => {
  it("should map 425 to B2", () => {
    expect(scoreToCefr(425)).toBe("B2");
  });

  it("should map 50 to A0", () => {
    expect(scoreToCefr(50)).toBe("A0");
  });

  it("should map 650 to C2", () => {
    expect(scoreToCefr(650)).toBe("C2");
  });

  it("should map boundary values", () => {
    expect(scoreToCefr(0)).toBe("A0");
    expect(scoreToCefr(100)).toBe("A1");
    expect(scoreToCefr(200)).toBe("A2");
    expect(scoreToCefr(300)).toBe("B1");
    expect(scoreToCefr(400)).toBe("B2");
    expect(scoreToCefr(500)).toBe("C1");
    expect(scoreToCefr(600)).toBe("C2");
    expect(scoreToCefr(1000)).toBe("C2");
  });

  it("should clamp values outside 0-1000", () => {
    expect(scoreToCefr(-100)).toBe("A0");
    expect(scoreToCefr(9999)).toBe("C2");
  });
});

// TC-336: CEFR mapping — cefrToScoreRange
describe("cefrToScoreRange", () => {
  it("should return { min: 400, max: 499 } for B2", () => {
    expect(cefrToScoreRange("B2")).toEqual({ min: 400, max: 499 });
  });

  it("should return { min: 100, max: 199 } for A1", () => {
    expect(cefrToScoreRange("A1")).toEqual({ min: 100, max: 199 });
  });

  it("should return correct ranges for all levels", () => {
    const expected: Record<CefrLevel, { min: number; max: number }> = {
      A0: { min: 0, max: 99 },
      A1: { min: 100, max: 199 },
      A2: { min: 200, max: 299 },
      B1: { min: 300, max: 399 },
      B2: { min: 400, max: 499 },
      C1: { min: 500, max: 599 },
      C2: { min: 600, max: 1000 },
    };
    for (const [level, range] of Object.entries(expected)) {
      expect(cefrToScoreRange(level as CefrLevel)).toEqual(range);
    }
  });
});

describe("cefrToMidScore", () => {
  it("returns 50 for A0", () => expect(cefrToMidScore("A0")).toBe(50));
  it("returns 150 for A1", () => expect(cefrToMidScore("A1")).toBe(150));
  it("returns 350 for B1", () => expect(cefrToMidScore("B1")).toBe(350));
  it("returns 650 for C2", () => expect(cefrToMidScore("C2")).toBe(650));
});

describe("scoreToDifficulty", () => {
  it("maps scores to difficulty in 100-point buckets + 50 offset", () => {
    expect(scoreToDifficulty(300)).toBe(350);
    expect(scoreToDifficulty(425)).toBe(450);
    expect(scoreToDifficulty(0)).toBe(100);
    expect(scoreToDifficulty(900)).toBe(700);
  });
});

describe("difficultyToScore", () => {
  it("clamps difficulty to 100-700", () => {
    expect(difficultyToScore(300)).toBe(300);
    expect(difficultyToScore(50)).toBe(100);
    expect(difficultyToScore(800)).toBe(700);
  });
});
