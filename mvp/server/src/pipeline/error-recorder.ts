/**
 * Error Recorder — L1 per-turn error persistence
 *
 * Called synchronously after each GraphRunner.run() completes.
 * Records errors to DB for later use by the Teaching Strategist and KG updater.
 * Duration target: <50ms, does not block the next turn.
 */

import { db } from "../db/index.js";
import { knowledgeGraph } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import type { GraphRunnerResult } from "../agents/graph-runner.js";

export interface ErrorSnapshot {
  grammarErrors: Array<{ type: string; original: string; correction: string }>;
  phonemeErrors: Array<{ phoneme: string; confidence: number }>;
  sceneIssues: Array<{ type: string; severity: string }>;
}

/**
 * Extract errors from a completed graph runner result.
 */
export function extractErrors(result: GraphRunnerResult): ErrorSnapshot {
  const state = result.finalState;

  const grammarErrors = (state?.textEvaluation?.errors || []).map((e) => ({
    type: e.type,
    original: e.original,
    correction: e.correction,
  }));

  const phonemeErrors = (state?.pronunciationEvaluation?.phonemeErrors || []).map((e) => ({
    phoneme: e.phoneme,
    confidence: e.confidence,
  }));

  const sceneIssues = (state?.sceneEvaluation?.issues || []).map((i) => ({
    type: i.type,
    severity: i.severity,
  }));

  return { grammarErrors, phonemeErrors, sceneIssues };
}

/**
 * Record errors from a single turn to the knowledge graph.
 * Updates node error counts and priority for each affected skill node.
 *
 * Called fire-and-forget from session pipeline after each turn.
 */
export async function recordTurnErrors(
  userId: number,
  errors: ErrorSnapshot,
): Promise<void> {
  try {
    const now = new Date();

    // Grammar errors → grammar nodes
    for (const e of errors.grammarErrors) {
      await upsertKGNode(userId, "grammar", e.type, now);
    }

    // Phoneme errors → phoneme nodes
    for (const e of errors.phonemeErrors) {
      await upsertKGNode(userId, "phoneme", e.phoneme, now);
    }

    // Scene issues → scene nodes
    for (const e of errors.sceneIssues) {
      await upsertKGNode(userId, "scene", e.type, now);
    }
  } catch (err) {
    console.error("[error-recorder] Failed to record turn errors:", err);
  }
}

/**
 * Upsert a knowledge graph node, incrementing error count and updating priority.
 */
async function upsertKGNode(
  userId: number,
  nodeType: string,
  nodeKey: string,
  now: Date,
): Promise<void> {
  // Check if node exists
  const existing = await db
    .select()
    .from(knowledgeGraph)
    .where(
      and(
        eq(knowledgeGraph.userId, userId),
        eq(knowledgeGraph.nodeType, nodeType),
        eq(knowledgeGraph.nodeKey, nodeKey),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    const node = existing[0];
    const newErrorCount = (node.errorCount || 0) + 1;
    // Priority increases with error count (higher = more attention needed)
    const newPriority = parseFloat(node.priority || "0") + 1;
    // Half-life shortens as error count grows (need more frequent review)
    const newHalfLife = Math.max(1, (node.halfLifeHours || 24) - 1);

    await db
      .update(knowledgeGraph)
      .set({
        errorCount: newErrorCount,
        lastSeenAt: now,
        lastErrorAt: now,
        halfLifeHours: newHalfLife,
        priority: String(newPriority),
        updatedAt: now,
      })
      .where(eq(knowledgeGraph.id, node.id));
  } else {
    await db.insert(knowledgeGraph).values({
      userId,
      nodeType,
      nodeKey,
      errorCount: 1,
      correctCount: 0,
      lastSeenAt: now,
      lastErrorAt: now,
      halfLifeHours: 24,
      priority: "1",
      dependencies: [],
      createdAt: now,
      updatedAt: now,
    });
  }
}
