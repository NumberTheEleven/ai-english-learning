import type { RoundScore } from "./termination.js";

const MIN_DIFFICULTY = 100;
const MAX_DIFFICULTY = 650;
const START_DIFFICULTY = 300;
const DELTA = 30;

export function startDifficulty(): number {
  return START_DIFFICULTY;
}

export function nextDifficulty(rounds: RoundScore[]): number {
  if (rounds.length < 2) {
    // first response: keep starting difficulty or nudge based on first result
    const last = rounds[rounds.length - 1];
    if (!last) return START_DIFFICULTY;
    if (last.overall > 500) return START_DIFFICULTY + DELTA;
    if (last.overall < 200) return START_DIFFICULTY - DELTA;
    return START_DIFFICULTY;
  }

  const recent = rounds.slice(-3);
  const trend = recent.reduce((acc, r, i, arr) => {
    if (i === 0) return 0;
    return acc + (r.overall - arr[i - 1].overall);
  }, 0) / (recent.length - 1);

  const currentDifficulty = rounds[rounds.length - 1]?.overall ?? START_DIFFICULTY;

  if (trend > 50) return clamp(currentDifficulty + DELTA * 2);
  if (trend > 15) return clamp(currentDifficulty + DELTA);
  if (trend < -50) return clamp(currentDifficulty - DELTA * 2);
  if (trend < -15) return clamp(currentDifficulty - DELTA);
  return currentDifficulty;
}

function clamp(v: number): number {
  return Math.max(MIN_DIFFICULTY, Math.min(MAX_DIFFICULTY, v));
}
