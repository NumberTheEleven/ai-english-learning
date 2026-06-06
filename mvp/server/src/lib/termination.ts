export interface RoundScore {
  round: number;
  overall: number;
}

export function standardDeviation(values: number[]): number {
  if (values.length < 2) return Infinity;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function shouldTerminate(rounds: RoundScore[]): boolean {
  if (rounds.length >= 20) return true;
  if (rounds.length < 5) return false;
  const recent = rounds.slice(-5).map((r) => r.overall);
  return standardDeviation(recent) < 15;
}

export function computeConfidence(rounds: RoundScore[]): number {
  if (rounds.length < 3) return 0;
  const recent = rounds.slice(-5).map((r) => r.overall);
  const sd = standardDeviation(recent);
  if (sd === Infinity) return 0;
  // lower stdDev → higher confidence, clamped to [0, 1]
  return Math.max(0, Math.min(1, 1 - sd / 100));
}

export function computeFinalScore(rounds: RoundScore[]): number {
  if (rounds.length === 0) return 300;
  const recent = rounds.slice(-5);
  const sum = recent.reduce((a, b) => a + b.overall, 0);
  return Math.round(sum / recent.length);
}
