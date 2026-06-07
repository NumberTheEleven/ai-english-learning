/**
 * KG Updater — L3 per-session Knowledge Graph consolidation
 *
 * Triggered on session end (wrapup → report transition, or session close).
 * Reads all errors from the session and recalculates node priorities with
 * weight decay, preparing the KG for the next session.
 *
 * Fire-and-forget: does NOT block session teardown.
 */

import { db } from "../db/index.js";
import { knowledgeGraph } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";

export interface SessionErrorSummary {
  userId: number;
  nodeType: string;
  nodeKey: string;
  sessionErrorCount: number;
}

/**
 * Consolidate a session's errors into the knowledge graph.
 * Reads per-turn error records from trace_runs and updates KG nodes.
 */
export async function consolidateSessionKG(
  userId: number,
  sessionErrors: SessionErrorSummary[],
): Promise<void> {
  try {
    const now = new Date();

    for (const err of sessionErrors) {
      // Find existing KG node
      const existing = await db
        .select()
        .from(knowledgeGraph)
        .where(
          and(
            eq(knowledgeGraph.userId, userId),
            eq(knowledgeGraph.nodeType, err.nodeType),
            eq(knowledgeGraph.nodeKey, err.nodeKey),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        const node = existing[0];
        // Weight decay: new_priority = old_priority * 0.8 + session_error_count
        const oldPriority = parseFloat(node.priority || "0");
        const newPriority = oldPriority * 0.8 + err.sessionErrorCount;

        // Recalculate half-life based on recency
        // If this session had errors: reduce half-life (more frequent review)
        // If no recent errors: increase half-life (mastering)
        const oldHalfLife = node.halfLifeHours || 24;
        let newHalfLife: number;
        if (err.sessionErrorCount > 0) {
          newHalfLife = Math.max(1, Math.floor(oldHalfLife * 0.7));
        } else {
          newHalfLife = Math.min(720, Math.floor(oldHalfLife * 1.5)); // cap at 30 days
        }

        await db
          .update(knowledgeGraph)
          .set({
            priority: String(newPriority),
            halfLifeHours: newHalfLife,
            updatedAt: now,
          })
          .where(eq(knowledgeGraph.id, node.id));
      } else {
        // First time seeing this node — create it
        await db.insert(knowledgeGraph).values({
          userId,
          nodeType: err.nodeType,
          nodeKey: err.nodeKey,
          errorCount: err.sessionErrorCount,
          correctCount: 0,
          lastSeenAt: now,
          lastErrorAt: err.sessionErrorCount > 0 ? now : null,
          halfLifeHours: err.sessionErrorCount > 0 ? 17 : 24,
          priority: String(err.sessionErrorCount),
          dependencies: [],
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    console.log(`[kg-updater] Consolidated ${sessionErrors.length} KG nodes for user ${userId}`);
  } catch (err) {
    console.error("[kg-updater] Failed to consolidate KG:", err);
  }
}

/**
 * Get the top-N priority nodes from the knowledge graph for a user.
 * Used at session start to set the initial agenda focus.
 */
export async function getTopWeaknesses(
  userId: number,
  limit = 5,
): Promise<Array<{ nodeType: string; nodeKey: string; priority: number; halfLifeHours: number }>> {
  const rows = await db
    .select()
    .from(knowledgeGraph)
    .where(eq(knowledgeGraph.userId, userId))
    .orderBy(desc(knowledgeGraph.priority))
    .limit(limit);

  return rows.map((r) => ({
    nodeType: r.nodeType,
    nodeKey: r.nodeKey,
    priority: parseFloat(r.priority || "0"),
    halfLifeHours: r.halfLifeHours || 24,
  }));
}
