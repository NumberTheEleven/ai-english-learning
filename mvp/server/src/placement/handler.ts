import { randomInt } from "crypto";
import type { RoundScore } from "../lib/termination.js";
import { computeConfidence, shouldTerminate, computeFinalScore } from "../lib/termination.js";
import { startDifficulty, nextDifficulty } from "../lib/adaptive.js";
import {
  createAbilityScore,
  grammarScoreFromErrors,
  vocabularyScoreFromDiversity,
  defaultTextModeScores,
  type DimensionScores,
  type AbilityScore,
} from "../lib/scoring.js";
import { db } from "../db/index.js";
import { learnerProfiles } from "../db/schema.js";
import { eq } from "drizzle-orm";

// In-memory store for active placement sessions (MVP: no Redis dependency for placement)
interface PlacementSession {
  sessionId: number;
  rounds: RoundScore[];
  dimensionRounds: DimensionScores[];
  createdAt: number;
}

const placementSessions = new Map<number, PlacementSession>();

function generateSessionId(): number {
  for (let i = 0; i < 100; i++) {
    const id = randomInt(100000, 999999);
    if (!placementSessions.has(id)) return id;
  }
  throw new Error("Failed to generate unique placement session ID");
}

export interface StartResponse {
  sessionId: number;
  openingQuestion: string;
  difficulty: number;
  round: number;
}

export interface AnswerRequest {
  sessionId: number;
  text: string;
}

export interface AnswerResponse {
  round: number;
  scores: DimensionScores;
  overall: number;
  nextQuestion?: string;
  nextDifficulty?: number;
  isComplete: boolean;
  result?: AbilityScore;
}

export function handlePlacementStart(): StartResponse {
  const sessionId = generateSessionId();
  const difficulty = startDifficulty();

  placementSessions.set(sessionId, {
    sessionId,
    rounds: [],
    dimensionRounds: [],
    createdAt: Date.now(),
  });

  return {
    sessionId,
    openingQuestion: getOpeningQuestion(difficulty),
    difficulty,
    round: 1,
  };
}

export function handlePlacementAnswer(req: AnswerRequest): AnswerResponse {
  const session = placementSessions.get(req.sessionId);
  if (!session) {
    throw new Error("Placement session not found");
  }

  const text = req.text.trim();
  const scores = evaluateText(text, session.rounds.length);
  const overall = Math.round(
    scores.grammar * 0.3 + scores.vocabulary * 0.25 + scores.pronunciation * 0.25 + scores.fluency * 0.2,
  );

  const roundNum = session.rounds.length + 1;
  session.rounds.push({ round: roundNum, overall });
  session.dimensionRounds.push(scores);

  const isComplete = shouldTerminate(session.rounds);

  if (isComplete) {
    const finalScore = createAbilityScore(
      averageDimensionScores(session.dimensionRounds),
      computeConfidence(session.rounds),
      session.rounds.length,
    );
    placementSessions.delete(req.sessionId);

    return {
      round: roundNum,
      scores,
      overall,
      isComplete: true,
      result: finalScore,
    };
  }

  const nextDiff = nextDifficulty(session.rounds);

  return {
    round: roundNum,
    scores,
    overall,
    nextQuestion: getQuestionForDifficulty(nextDiff, roundNum),
    nextDifficulty: nextDiff,
    isComplete: false,
  };
}

export function handlePlacementResult(sessionId: number): AbilityScore | null {
  const session = placementSessions.get(sessionId);
  if (!session) return null;

  const avgScores = averageDimensionScores(session.dimensionRounds);
  const existingRounds: RoundScore[] = session.rounds.map((r) => ({ round: r.round, overall: r.overall }));
  return createAbilityScore(
    avgScores,
    computeConfidence(existingRounds),
    session.rounds.length,
  );
}

export async function persistAbilityScore(
  userId: number,
  score: AbilityScore,
): Promise<void> {
  try {
    await db
      .update(learnerProfiles)
      .set({ abilityScore: score as unknown as Record<string, unknown> })
      .where(eq(learnerProfiles.userId, userId))
      .execute();
  } catch {
    // Non-critical: score is also cached client-side
    console.error("[placement] Failed to persist ability score");
  }
}

function evaluateText(text: string, roundIndex: number): DimensionScores {
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const uniqueCount = new Set(words.map((w) => w.toLowerCase())).size;

  // Simple heuristic evaluation (no LLM needed for adaptive loop)
  const grammarScore = grammarScoreFromErrors(0, wordCount); // placeholder, will be refined by LLM
  const vocabScore = vocabularyScoreFromDiversity(uniqueCount, wordCount);

  // Add noise to simulate real evaluation variance (replaced by LLM eval in prod)
  const noise = (roundIndex - 2) * 5;
  return defaultTextModeScores(
    Math.min(900, Math.max(100, grammarScore + noise)),
    Math.min(900, Math.max(100, vocabScore + noise)),
  );
}

function averageDimensionScores(all: DimensionScores[]): DimensionScores {
  if (all.length === 0) return { grammar: 300, vocabulary: 300, pronunciation: 300, fluency: 300 };
  const count = all.length;
  return {
    grammar: Math.round(all.reduce((s, v) => s + v.grammar, 0) / count),
    vocabulary: Math.round(all.reduce((s, v) => s + v.vocabulary, 0) / count),
    pronunciation: Math.round(all.reduce((s, v) => s + v.pronunciation, 0) / count),
    fluency: Math.round(all.reduce((s, v) => s + v.fluency, 0) / count),
  };
}

const OPENING_QUESTIONS: Record<number, string> = {
  150: "Hello! Can you tell me your name and where you're from?",
  250: "Hi there! What do you like to do in your free time?",
  350: "Let's talk about your daily routine. What's a typical day like for you?",
  450: "Describe a memorable experience you've had recently. What happened and how did you feel?",
  550: "What's your opinion on the impact of technology on our daily lives? Can you give some specific examples?",
  650: "Some people believe that learning a foreign language changes the way we think. Do you agree or disagree?",
};

function findClosestDifficulty(score: number): number {
  const keys = Object.keys(OPENING_QUESTIONS).map(Number);
  return keys.reduce((prev, curr) =>
    Math.abs(curr - score) < Math.abs(prev - score) ? curr : prev,
  );
}

function getOpeningQuestion(difficulty: number): string {
  const key = findClosestDifficulty(difficulty);
  return OPENING_QUESTIONS[key] || OPENING_QUESTIONS[350];
}

const FOLLOW_UP_QUESTIONS: Record<number, string[]> = {
  150: [
    "What's your favorite food?",
    "Can you describe your family?",
    "What color do you like best? Why?",
    "Do you have any pets?",
  ],
  250: [
    "What did you do last weekend?",
    "Do you enjoy cooking? What's your favorite dish?",
    "Tell me about your best friend.",
    "What kind of weather do you prefer?",
  ],
  350: [
    "What's the most interesting place you've ever visited?",
    "How do you usually spend your weekends?",
    "What kind of job would you like to have in the future?",
    "Do you prefer reading books or watching movies? Why?",
  ],
  450: [
    "What's a skill you'd like to learn and why?",
    "Describe a challenge you've overcome recently.",
    "What role does education play in a person's success?",
    "How has your hometown changed over the years?",
  ],
  550: [
    "What are the biggest environmental challenges facing the world today?",
    "How do social media platforms influence public opinion?",
    "Is it better to work for a large corporation or a small startup? Why?",
    "What qualities make someone a great leader?",
  ],
  650: [
    "Discuss the ethical implications of artificial intelligence in healthcare.",
    "How does globalization affect cultural identity?",
    "What should governments prioritize: economic growth or environmental protection?",
    "Analyze the role of education in reducing social inequality.",
  ],
};

function getQuestionForDifficulty(difficulty: number, round: number): string {
  const key = findClosestDifficulty(difficulty);
  const questions = FOLLOW_UP_QUESTIONS[key] || FOLLOW_UP_QUESTIONS[350];
  // cycle through questions based on round
  return questions[(round - 1) % questions.length];
}
