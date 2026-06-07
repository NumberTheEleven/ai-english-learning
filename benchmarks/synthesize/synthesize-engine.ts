import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import type { GoldenCase } from "../types";
import type { LLMMessage } from "../../src/lib/adapters/types";
import { DeepSeekAdapter } from "../../src/lib/adapters/deepseek.adapter";

import { buildNodeLevelPrompt } from "./prompts/node-level";
import { buildTurnLevelPrompt } from "./prompts/turn-level";
import { buildSessionLevelPrompt } from "./prompts/session-level";

// ─── Helpers ─────────────────────────────────────────────────────────────

const DEFAULT_COUNT = 5;
const DEFAULT_VERSION = "1.0.0";

/**
 * Build the LLM prompt messages for the given level and parameters.
 */
function buildPrompt(
  level: "node" | "turn" | "session",
  templateParams: Record<string, unknown>,
  count: number
): LLMMessage[] {
  switch (level) {
    case "node":
      return buildNodeLevelPrompt({
        node: templateParams.node as string,
        cefr: templateParams.cefr as string,
        errorType: templateParams.errorType as string | undefined,
        count,
      });

    case "turn":
      return buildTurnLevelPrompt({
        scenario: templateParams.scenario as string,
        cefr: templateParams.cefr as string,
        robustnessType: templateParams.robustnessType as string | undefined,
        count,
      });

    case "session":
      return buildSessionLevelPrompt({
        scenario: templateParams.scenario as string,
        cefr: templateParams.cefr as string,
        turnCount: templateParams.turnCount as number,
        count,
      });

    default:
      throw new Error(`Unknown synthesis level: ${level}`);
  }
}

/**
 * Extract a JSON array from LLM response text.
 * Handles cases where the LLM wraps JSON in markdown code fences or adds preamble.
 */
function extractJsonArray(content: string): unknown[] {
  // Try direct parse first
  const trimmed = content.trim();
  if (trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // fall through to regex extraction
    }
  }

  // Try extracting from markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // fall through
    }
  }

  // Try finding the outermost array brackets
  const arrayMatch = trimmed.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[0]);
    } catch {
      // fall through
    }
  }

  throw new Error("Failed to extract JSON array from LLM response");
}

/**
 * Enrich a parsed case with generated_at timestamp, generation_params, and version.
 */
function enrichCase(
  rawCase: Record<string, unknown>,
  level: string,
  templateParams: Record<string, unknown>,
  index: number
): GoldenCase {
  const now = new Date().toISOString();
  const generationParams = {
    level,
    ...templateParams,
    model: "deepseek-chat",
    temperature: 0.7,
  };

  // Ensure case_id exists — use crypto.randomUUID() for guaranteed uniqueness
  if (!rawCase.case_id) {
    rawCase.case_id = `synthesized-${level}-${randomUUID()}`;
  }

  // Ensure version
  if (!rawCase.version) {
    rawCase.version = DEFAULT_VERSION;
  }

  // Stamp metadata
  rawCase.generated_at = now;
  rawCase.generation_params = generationParams;

  // For session-level cases, enrich nested turns too
  if (level === "session" && Array.isArray(rawCase.turns)) {
    rawCase.turns = (rawCase.turns as Record<string, unknown>[]).map(
      (turn, turnIndex) => ({
        ...turn,
        generated_at: (turn.generated_at as string) || now,
        generation_params: (turn.generation_params as Record<string, unknown>) || {
          ...generationParams,
          turnIndex,
        },
        version: (turn.version as string) || DEFAULT_VERSION,
      })
    );
  }

  return rawCase as unknown as GoldenCase;
}

// ─── Public API ──────────────────────────────────────────────────────────

/**
 * Synthesize golden test cases using the DeepSeek LLM.
 *
 * @param options.level     — "node" | "turn" | "session"
 * @param options.templateParams — parameters forwarded to the prompt builder
 * @param options.count     — number of cases to generate (default 5)
 * @returns array of enriched GoldenCase objects, or empty array on failure
 */
export async function synthesize(options: {
  level: "node" | "turn" | "session";
  templateParams: Record<string, unknown>;
  count?: number;
}): Promise<GoldenCase[]> {
  const { level, templateParams } = options;
  const count = options.count ?? DEFAULT_COUNT;

  // 1. Build the prompt
  const messages = buildPrompt(level, templateParams, count);

  // 2. Call DeepSeek (large token budget for multi-case JSON output)
  const llm = new DeepSeekAdapter({ temperature: 0.7, maxTokens: 4096 });

  let response;
  try {
    response = await llm.generate(messages);
  } catch (err) {
    console.warn(
      `[synthesize] LLM call failed for level="${level}":`,
      err instanceof Error ? err.message : err
    );
    return [];
  }

  // 3. Parse the JSON response
  let rawCases: unknown[];
  try {
    rawCases = extractJsonArray(response.content);
  } catch (err) {
    console.warn(
      `[synthesize] JSON parse failed for level="${level}":`,
      err instanceof Error ? err.message : err
    );
    console.warn(`[synthesize] Raw response (first 500 chars): ${response.content.slice(0, 500)}`);
    return [];
  }

  if (!Array.isArray(rawCases) || rawCases.length === 0) {
    console.warn(`[synthesize] LLM returned empty or non-array result for level="${level}".`);
    return [];
  }

  // 4. Enrich each case with metadata
  const cases: GoldenCase[] = rawCases.map((raw, index) =>
    enrichCase(raw as Record<string, unknown>, level, templateParams, index)
  );

  return cases;
}

/**
 * Write golden cases to a JSONL file at benchmarks/cases/{level}/{name}.jsonl.
 * Creates directories if they don't exist.
 */
export function writeGoldenCases(
  cases: GoldenCase[],
  level: string,
  name: string
): void {
  const casesDir = path.resolve("benchmarks", "cases", level);

  // Ensure directory exists
  if (!fs.existsSync(casesDir)) {
    fs.mkdirSync(casesDir, { recursive: true });
  }

  const filePath = path.join(casesDir, `${name}.jsonl`);
  const lines = cases.map((c) => JSON.stringify(c)).join("\n");

  // Write with trailing newline if there are cases
  const content = lines.length > 0 ? lines + "\n" : "";
  fs.writeFileSync(filePath, content, "utf-8");

  console.log(`[synthesize] Wrote ${cases.length} case(s) to ${filePath}`);
}
