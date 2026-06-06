/** CEFR score mapping — bidirectional conversion between 0-1000 scale and CEFR levels */

export type CefrLevel = "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

const CEFR_BANDS: { level: CefrLevel; min: number; max: number }[] = [
  { level: "A0", min: 0, max: 99 },
  { level: "A1", min: 100, max: 199 },
  { level: "A2", min: 200, max: 299 },
  { level: "B1", min: 300, max: 399 },
  { level: "B2", min: 400, max: 499 },
  { level: "C1", min: 500, max: 599 },
  { level: "C2", min: 600, max: 1000 },
];

export function scoreToCefr(score: number): CefrLevel {
  const clamped = Math.max(0, Math.min(1000, Math.round(score)));
  for (const band of CEFR_BANDS) {
    if (clamped >= band.min && clamped <= band.max) return band.level;
  }
  return "C2";
}

export function cefrToScoreRange(level: CefrLevel): { min: number; max: number } {
  const band = CEFR_BANDS.find((b) => b.level === level);
  if (!band) return { min: 0, max: 99 };
  return { min: band.min, max: band.max };
}

export function cefrToMidScore(level: CefrLevel): number {
  const range = cefrToScoreRange(level);
  if (level === "C2") return 650;
  if (level === "A0") return 50;
  return Math.round((range.min + range.max) / 2);
}

export function scoreToDifficulty(score: number): number {
  return Math.max(100, Math.min(700, Math.round(score / 100) * 100 + 50));
}

export function difficultyToScore(difficulty: number): number {
  return Math.max(100, Math.min(700, difficulty));
}
