/**
 * Session End Report
 * Generates a comprehensive session summary after wrapup
 */

import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { sessions, learningRecords, recordings, scenarios } from "../db/schema.js";
import type { ConversationTurn, TextError, PronunciationScores } from "../agents/state.js";

export interface SessionReport {
  sessionId: number;
  userId: number;
  scenarioId: string;
  durationMinutes: number;
  totalRounds: number;
  pronunciationSummary: {
    avgOverall: number;
    avgAccuracy: number;
    avgFluency: number;
    avgProsody: number;
  };
  grammarSummary: {
    totalErrors: number;
    errorDensity: number;  // errors per round
    topErrors: Array<{ type: string; pattern: string; count: number }>;
  };
  teachingCoverage: {
    vocabularyCovered: string[];
    grammarCovered: string[];
  };
  suggestions: string[];
}

/**
 * Generate session end report
 * Aggregates all data from the session into a structured report
 */
export async function generateSessionReport(
  sessionId: number,
  conversationHistory: ConversationTurn[],
  agendaLedger: { coveredVocabulary: string[]; coveredGrammar: string[] },
): Promise<SessionReport> {
  // Load session metadata
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  const durationMinutes = (Date.now() - session.startedAt.getTime()) / 60000;
  const totalRounds = conversationHistory.filter(t => t.role === "user").length;

  // Aggregate pronunciation scores
  const pronunciationScores = conversationHistory
    .filter(t => t.pronunciationScores)
    .map(t => t.pronunciationScores!);

  const pronunciationSummary = aggregatePronunciation(pronunciationScores);

  // Aggregate grammar errors
  const allErrors = conversationHistory
    .filter(t => t.corrections?.length)
    .flatMap(t => t.corrections!);

  const grammarSummary = aggregateGrammar(allErrors, totalRounds);

  // Teaching coverage
  const teachingCoverage = {
    vocabularyCovered: agendaLedger.coveredVocabulary,
    grammarCovered: agendaLedger.coveredGrammar,
  };

  // Generate suggestions
  const suggestions = generateSuggestions(pronunciationSummary, grammarSummary, totalRounds);

  const report: SessionReport = {
    sessionId,
    userId: session.userId,
    scenarioId: session.scenarioId.toString(), // scenarioId is integer in DB
    durationMinutes: Math.round(durationMinutes * 10) / 10,
    totalRounds,
    pronunciationSummary,
    grammarSummary,
    teachingCoverage,
    suggestions,
  };

  // Persist learning record (match schema fields)
  await db.insert(learningRecords).values({
    sessionId,
    userId: session.userId,
    pronunciationAvg: pronunciationSummary as any,
    fluencyAvg: pronunciationSummary.avgFluency as any,
    grammarErrorDensity: grammarSummary.errorDensity as any,
    topGrammarErrors: grammarSummary.topErrors as any,
    trendSnapshot: report as any,
    teachingCoverage: teachingCoverage as any,
  });

  // Save conversation turns as individual recordings
  for (const turn of conversationHistory) {
    await db.insert(recordings).values({
      sessionId,
      role: turn.role,
      text: turn.text,
      pronunciationScores: (turn.pronunciationScores || null) as any,
      grammarErrors: (turn.corrections || null) as any,
    });
  }

  // Mark session as ended
  await db
    .update(sessions)
    .set({ phase: "report", endedAt: new Date() })
    .where(eq(sessions.id, sessionId));

  console.log(`[session-report] Session ${sessionId} report: ${totalRounds} rounds, ${durationMinutes.toFixed(1)} min`);

  return report;
}

function aggregatePronunciation(scores: PronunciationScores[]): SessionReport["pronunciationSummary"] {
  if (scores.length === 0) {
    return { avgOverall: 0, avgAccuracy: 0, avgFluency: 0, avgProsody: 0 };
  }

  const avg = (arr: number[]) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);

  return {
    avgOverall: avg(scores.map(s => s.overall)),
    avgAccuracy: avg(scores.map(s => s.accuracy)),
    avgFluency: avg(scores.map(s => s.fluency)),
    avgProsody: avg(scores.map(s => s.prosody)),
  };
}

function aggregateGrammar(errors: TextError[], totalRounds: number): SessionReport["grammarSummary"] {
  const errorCounts = new Map<string, number>();
  for (const err of errors) {
    const key = `${err.type}:${err.original}`;
    errorCounts.set(key, (errorCounts.get(key) || 0) + 1);
  }

  const topErrors = [...errorCounts.entries()]
    .map(([key, count]) => {
      const [type, pattern] = key.split(":");
      return { type, pattern, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalErrors: errors.length,
    errorDensity: totalRounds > 0 ? Math.round((errors.length / totalRounds) * 100) / 100 : 0,
    topErrors,
  };
}

function generateSuggestions(
  pronunciation: SessionReport["pronunciationSummary"],
  grammar: SessionReport["grammarSummary"],
  totalRounds: number,
): string[] {
  const suggestions: string[] = [];

  if (pronunciation.avgFluency < 70) {
    suggestions.push("Practice speaking at a steady pace. Try shadowing native speakers from videos.");
  }

  if (pronunciation.avgProsody < 70) {
    suggestions.push("Work on sentence stress and intonation. Listen to podcasts and mimic the rhythm.");
  }

  if (grammar.errorDensity > 1.5) {
    suggestions.push("Focus on grammar fundamentals. Review common verb tenses and subject-verb agreement.");
  }

  const grammarErrors = grammar.topErrors.filter(e => e.type === "grammar");
  if (grammarErrors.length > 0) {
    const pattern = grammarErrors[0].pattern;
    suggestions.push(`Your most common error was "${pattern}". Practice this specific pattern.`);
  }

  if (totalRounds < 10) {
    suggestions.push("Try to speak more! Longer conversations help build fluency.");
  }

  if (suggestions.length === 0) {
    suggestions.push("Great session! Keep practicing regularly to maintain and improve your skills.");
  }

  return suggestions;
}
