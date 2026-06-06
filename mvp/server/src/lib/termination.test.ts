import { describe, it, expect } from "vitest";
import { shouldTerminate, computeConfidence, computeFinalScore, standardDeviation } from "./termination.js";
import type { RoundScore } from "./termination.js";

describe("standardDeviation", () => {
  it("returns Infinity for < 2 values", () => {
    expect(standardDeviation([100])).toBe(Infinity);
    expect(standardDeviation([])).toBe(Infinity);
  });

  it("returns 0 for identical values", () => {
    expect(standardDeviation([300, 300, 300])).toBe(0);
  });

  it("computes correct value", () => {
    // [300, 305, 295, 302, 298]
    // mean = 300, variance = (0+25+25+4+4)/4 = 14.5, sd = sqrt(14.5) ≈ 3.807...
    const sd = standardDeviation([300, 305, 295, 302, 298]);
    expect(sd).toBeCloseTo(3.808, 1);
  });
});

// TC-325: confidence threshold termination
describe("shouldTerminate", () => {
  it("should terminate when std dev < 15 (TC-325)", () => {
    const rounds: RoundScore[] = [
      { round: 1, overall: 300 },
      { round: 2, overall: 305 },
      { round: 3, overall: 295 },
      { round: 4, overall: 302 },
      { round: 5, overall: 298 },
    ];
    expect(shouldTerminate(rounds)).toBe(true);
  });

  // TC-326: low confidence continues
  it("should not terminate when std dev > 15 (TC-326)", () => {
    const rounds: RoundScore[] = [
      { round: 1, overall: 300 },
      { round: 2, overall: 400 },
      { round: 3, overall: 200 },
      { round: 4, overall: 350 },
      { round: 5, overall: 250 },
    ];
    expect(shouldTerminate(rounds)).toBe(false);
  });

  // TC-327: max 20 rounds force termination
  it("should force terminate at 20 rounds regardless of variance (TC-327)", () => {
    const rounds: RoundScore[] = Array.from({ length: 20 }, (_, i) => ({
      round: i + 1,
      overall: i % 2 === 0 ? 200 : 600, // high variance
    }));
    expect(rounds.length).toBe(20);
    expect(shouldTerminate(rounds)).toBe(true);
  });

  // TC-328: min 5 rounds before termination
  it("should not terminate before 5 rounds even with low variance (TC-328)", () => {
    const rounds: RoundScore[] = [
      { round: 1, overall: 300 },
      { round: 2, overall: 302 },
      { round: 3, overall: 298 },
    ];
    expect(shouldTerminate(rounds)).toBe(false);
  });

  it("should not terminate at exactly 19 rounds with high variance", () => {
    const rounds: RoundScore[] = Array.from({ length: 19 }, (_, i) => ({
      round: i + 1,
      overall: i % 2 === 0 ? 200 : 600,
    }));
    expect(shouldTerminate(rounds)).toBe(false);
  });
});

describe("computeConfidence", () => {
  it("returns 0 for < 3 rounds", () => {
    expect(computeConfidence([{ round: 1, overall: 300 }])).toBe(0);
  });

  it("returns high confidence for consistent scores", () => {
    const rounds: RoundScore[] = [
      { round: 1, overall: 300 },
      { round: 2, overall: 302 },
      { round: 3, overall: 298 },
      { round: 4, overall: 301 },
      { round: 5, overall: 299 },
    ];
    const conf = computeConfidence(rounds);
    expect(conf).toBeGreaterThan(0.9);
  });

  it("returns low confidence for inconsistent scores", () => {
    const rounds: RoundScore[] = [
      { round: 1, overall: 200 },
      { round: 2, overall: 600 },
      { round: 3, overall: 300 },
      { round: 4, overall: 500 },
      { round: 5, overall: 200 },
    ];
    const conf = computeConfidence(rounds);
    expect(conf).toBeLessThan(0.5);
  });
});

describe("computeFinalScore", () => {
  it("returns 300 default for empty rounds", () => {
    expect(computeFinalScore([])).toBe(300);
  });

  it("averages last 5 rounds", () => {
    const rounds: RoundScore[] = [
      { round: 1, overall: 100 },
      { round: 2, overall: 100 },
      { round: 3, overall: 300 },
      { round: 4, overall: 300 },
      { round: 5, overall: 400 },
      { round: 6, overall: 400 },
      { round: 7, overall: 500 },
    ];
    // Last 5: 300,300,400,400,500 → avg = 380
    expect(computeFinalScore(rounds)).toBe(380);
  });
});
