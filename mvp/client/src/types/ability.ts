export interface DimensionScores {
  grammar: number;
  vocabulary: number;
  pronunciation: number;
  fluency: number;
}

export interface AbilityScore {
  overall: number;
  grammar: number;
  vocabulary: number;
  pronunciation: number;
  fluency: number;
  cefrLevel: string;
  confidence: number;
  assessedAt: number;
  rounds: number;
}
