import { db } from "@/db";
import { learnerProfiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { KnowledgeState } from "@/lib/types/db";

export interface LearnerFact {
  knownVocab: string[];
  weakGrammar: Array<{ type: string; count: number }>;
  facts: Record<string, unknown>;
}

export async function getOrCreateProfile(userId: number): Promise<LearnerFact> {
  const existing = await db.query.learnerProfiles.findFirst({
    where: eq(learnerProfiles.userId, userId),
  });

  if (existing) {
    const ks = existing.knowledgeState as KnowledgeState;
    return {
      knownVocab: ks.knownVocab ?? [],
      weakGrammar: ks.weakGrammar ?? [],
      facts: ks.facts ?? {},
    };
  }

  // Create default profile
  const [created] = await db
    .insert(learnerProfiles)
    .values({
      userId,
      knowledgeState: {
        knownVocab: [],
        weakGrammar: [],
        facts: {},
      },
    })
    .returning();

  return {
    knownVocab: [],
    weakGrammar: [],
    facts: {},
  };
}

export async function updateProfile(userId: number, facts: LearnerFact): Promise<void> {
  await db
    .update(learnerProfiles)
    .set({
      knowledgeState: {
        knownVocab: facts.knownVocab ?? [],
        weakGrammar: facts.weakGrammar ?? [],
        facts: facts.facts ?? {},
      },
      updatedAt: new Date(),
    })
    .where(eq(learnerProfiles.userId, userId));
}

export async function mergeProfileFacts(
  existing: LearnerFact,
  extracted: Partial<LearnerFact>
): Promise<LearnerFact> {
  // Merge vocab lists, deduplicate
  const newVocab = extracted.knownVocab ?? [];
  const mergedVocab = Array.from(new Set([...existing.knownVocab, ...newVocab])).slice(0, 50);

  // Merge grammar errors — sum counts for same types
  const grammarMap = new Map<string, number>();
  for (const g of existing.weakGrammar) {
    grammarMap.set(g.type, (grammarMap.get(g.type) ?? 0) + g.count);
  }
  for (const g of extracted.weakGrammar ?? []) {
    grammarMap.set(g.type, (grammarMap.get(g.type) ?? 0) + g.count);
  }
  const mergedGrammar = Array.from(grammarMap.entries()).map(([type, count]) => ({
    type,
    count,
  }));

  // Merge facts — extracted takes precedence for same keys
  const mergedFacts = {
    ...existing.facts,
    ...(extracted.facts ?? {}),
  };

  return {
    knownVocab: mergedVocab,
    weakGrammar: mergedGrammar,
    facts: mergedFacts,
  };
}
