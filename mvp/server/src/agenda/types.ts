import { CefrLevel, TeachingStrategy } from "@mvp/shared";

/**
 * Teaching Agenda — stored in Redis, updated every 5-8 rounds by Teaching Strategist
 */

export interface TeachingPhase {
  phase: string; // "warmup", "core-1", "core-2", "wrapup"
  weight: number; // 0-1, proportion of session time
  focus: string[]; // vocabulary, grammar, or topic focus
  instructions: string; // guidance for Conversation Tutor
  role?: string; // AI persona for this phase (overrides scenario-level aiRole)
  openingLine?: string; // phase-specific opening line (overrides scenario-level opening)
}

export interface ActiveFocus {
  vocabulary: string[];
  grammarPoint: string | null;
  functionGoal: string | null;
}

export interface UserSnapshot {
  recentPronunciationAvg: number; // 0-100
  recentErrorDensity: number; // errors per minute
  engagement: number; // 0-1, estimated from response length and variety
  fatigueIndicator: number; // 0-1, based on session duration and error patterns
}

export interface AgendaDecisions {
  difficultyDelta: number; // -0.2 to +0.2
  correctionFrequency: "high" | "medium" | "low";
  shouldWrapup: boolean;
  nextPhaseTransition: number | null; // round index for phase change
}

export interface TeachingLedger {
  coveredVocabulary: string[];
  coveredGrammar: string[];
  userErrorsByType: Record<string, number>; // { grammar_type: count }
  userStrengths: string[];
  pendingTopics: string[];
}

export interface TeachingAgenda {
  sessionId: number;
  scenarioId: number;
  cefrLevel: CefrLevel;

  // Progress tracking
  currentPhase: string;
  phaseProgress: number; // 0-1 within current phase
  overallProgress: number; // 0-1 across all phases
  roundsInCurrentPhase: number;
  totalRounds: number;

  // Active teaching focus
  activeFocus: ActiveFocus;

  // User state snapshot
  userSnapshot: UserSnapshot;

  // Teaching decisions
  decisions: AgendaDecisions;

  // Coverage tracking
  ledger: TeachingLedger;

  // Timestamps
  createdAt: number;
  updatedAt: number;
}

// Default agenda structure
export function createDefaultAgenda(
  sessionId: number,
  scenarioId: number,
  cefrLevel: CefrLevel
): TeachingAgenda {
  const now = Date.now();
  return {
    sessionId,
    scenarioId,
    cefrLevel,
    currentPhase: "init",
    phaseProgress: 0,
    overallProgress: 0,
    roundsInCurrentPhase: 0,
    totalRounds: 0,
    activeFocus: {
      vocabulary: [],
      grammarPoint: null,
      functionGoal: null,
    },
    userSnapshot: {
      recentPronunciationAvg: 0,
      recentErrorDensity: 0,
      engagement: 0.5,
      fatigueIndicator: 0,
    },
    decisions: {
      difficultyDelta: 0,
      correctionFrequency: "medium",
      shouldWrapup: false,
      nextPhaseTransition: null,
    },
    ledger: {
      coveredVocabulary: [],
      coveredGrammar: [],
      userErrorsByType: {},
      userStrengths: [],
      pendingTopics: [],
    },
    createdAt: now,
    updatedAt: now,
  };
}
