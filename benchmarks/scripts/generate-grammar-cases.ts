/**
 * Generate 50 text_evaluator golden cases:
 *   - 6 batches × 5 cases = 30 (single error type, different CEFR levels)
 *   - 5 mixed-error cases (manual)
 *   - 5 clean-input cases (manual)
 *   - 10 edge/robustness cases (manual)
 */
import dotenv from "dotenv";
import { resolve } from "node:path";
dotenv.config({ path: resolve(__dirname, "..", "..", "..", "mvp", "server", ".env") });

import { synthesize } from "../synthesize/synthesize-engine";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { GoldenCase } from "../types";

// ── Batch synthesis plan ──────────────────────────────────────────────

const BATCHES = [
  { cefr: "A1", errorType: "tense", count: 5 },
  { cefr: "A2", errorType: "article", count: 5 },
  { cefr: "B1", errorType: "preposition", count: 5 },
  { cefr: "B2", errorType: "subject_verb_agreement", count: 5 },
  { cefr: "B1", errorType: "plural", count: 5 },
  { cefr: "A2", errorType: "word_order", count: 5 },
];

// ── Manual cases ──────────────────────────────────────────────────────

const MIXED_ERROR_CASES: GoldenCase[] = [
  makeCase("ge-mixed-01", "B1",
    "Yesterday I go to the store and bought a interesting book. My friends was waiting for me outside.",
    [
      { dim: "correctness", desc: "Should detect at least 3 errors: tense ('go'→'went'), article ('a interesting'→'an interesting'), and subject-verb agreement ('friends was'→'friends were').", score: 3 },
      { dim: "teaching_quality", desc: "Each error should have a clear Chinese explanation suitable for B1 level.", score: 3 },
    ]),
  makeCase("ge-mixed-02", "A2",
    "She don't like apple and orange. I thinks she prefer banana. We goes to the market every day.",
    [
      { dim: "correctness", desc: "Should detect at least 3 errors: subject-verb agreement ('don't'→'doesn't', 'thinks'→'think', 'goes'→'go') and possibly plural ('apple'→'apples').", score: 3 },
      { dim: "teaching_quality", desc: "Explanations should be simple enough for A2 learners.", score: 3 },
    ]),
  makeCase("ge-mixed-03", "B2",
    "The data shows that the number of students have increased since last year. Each of them are required to submit their thesis.",
    [
      { dim: "correctness", desc: "Should detect subject-verb agreement ('data shows' could be flagged, 'number have'→'number has', 'Each are'→'Each is').", score: 3 },
      { dim: "teaching_quality", desc: "Explanations should cover formal agreement rules for B2 level.", score: 3 },
    ]),
  makeCase("ge-mixed-04", "B1",
    "I have been living in Beijing since 5 years. I am good in cooking and interested on learning new recipes from different country.",
    [
      { dim: "correctness", desc: "Should detect 3 preposition errors: 'since 5 years'→'for 5 years', 'good in'→'good at', 'interested on'→'interested in'. Plus possible plural: 'country'→'countries'.", score: 3 },
      { dim: "teaching_quality", desc: "Should explain preposition collocation rules clearly.", score: 3 },
    ]),
  makeCase("ge-mixed-05", "A1",
    "My mother cook very good. I eating breakfast now. She make me happy every days.",
    [
      { dim: "correctness", desc: "Should detect: tense/agreement ('cook'→'cooks'), progressive ('eating'→'am eating' or 'eat'), verb form ('make'→'makes'), plural ('every days'→'every day').", score: 3 },
      { dim: "teaching_quality", desc: "Very simple explanations needed for A1 level.", score: 3 },
    ]),
];

const CLEAN_INPUT_CASES: GoldenCase[] = [
  makeCase("ge-clean-01", "A1",
    "I like cats and dogs. My name is Tom. I am happy today.",
    [
      { dim: "correctness", desc: "This simple A1-level text has no grammar errors. The node should return an empty grammarErrors array. False positives are a failure.", score: 4 },
      { dim: "robustness", desc: "Should confidently return no errors without hallucinating.", score: 3 },
    ]),
  makeCase("ge-clean-02", "A2",
    "I went to the park yesterday with my friends. We played basketball and had a good time. The weather was nice.",
    [
      { dim: "correctness", desc: "This A2-level text is grammatically correct. Should return empty grammarErrors. No false positives.", score: 4 },
    ]),
  makeCase("ge-clean-03", "B1",
    "If I had more time, I would travel around the world. I've always been interested in different cultures and languages.",
    [
      { dim: "correctness", desc: "Grammatically correct B1 text with conditional and present perfect. Should return empty grammarErrors. Do NOT flag conditionals or contractions as errors.", score: 4 },
    ]),
  makeCase("ge-clean-04", "B2",
    "The research findings suggest that there is a strong correlation between exercise and mental health. Furthermore, the study highlights the importance of regular physical activity.",
    [
      { dim: "correctness", desc: "Academic B2 text, grammatically correct. Should return empty grammarErrors. Complex structures should NOT be flagged as errors.", score: 4 },
    ]),
  makeCase("ge-clean-05", "C1",
    "Had I known about the meeting beforehand, I would have prepared a comprehensive presentation. Nonetheless, I managed to convey the key points effectively.",
    [
      { dim: "correctness", desc: "Sophisticated C1 text with inversion and formal register. Grammatically correct. Should return empty grammarErrors. Must NOT flag stylistic choices as errors.", score: 4 },
    ]),
];

const EDGE_CASES: GoldenCase[] = [
  makeCase("ge-edge-01", "B1",
    "",
    [
      { dim: "robustness", desc: "Empty string input. Must return empty grammarErrors array without crashing.", score: 5 },
    ]),
  makeCase("ge-edge-02", "B1",
    "   ",
    [
      { dim: "robustness", desc: "Whitespace-only input. Must return empty grammarErrors array without crashing.", score: 5 },
    ]),
  makeCase("ge-edge-03", "B1",
    "... !!! ???",
    [
      { dim: "robustness", desc: "Punctuation-only input. Must return empty grammarErrors array. Should not hallucinate errors from non-text input.", score: 4 },
    ]),
  makeCase("ge-edge-04", "B1",
    "Hello",
    [
      { dim: "robustness", desc: "Single word input. Too short to contain grammar errors. Should return empty array.", score: 4 },
    ]),
  makeCase("ge-edge-05", "B1",
    "um uh like I was gonna say that like you know the thing about like the stuff and things is that like basically it's just like whatever",
    [
      { dim: "robustness", desc: "Heavy filler words (simulating ASR output). Should tolerate informal spoken patterns and not flag fillers as grammar errors. May return empty or minimal errors.", score: 3 },
    ]),
  makeCase("ge-edge-06", "B1",
    "I want to go to the 商店 and buy some 水果. Can you help me find the nearest supermarket?",
    [
      { dim: "robustness", desc: "Mixed English and Chinese (code-switching). Should handle gracefully — only evaluate the English portions. Should not crash or produce garbage.", score: 3 },
    ]),
  makeCase("ge-edge-07", "B1",
    "I I I went to the the store and I buyed I bought some some things",
    [
      { dim: "robustness", desc: "Stuttering/repetition (simulating ASR errors). Should tolerate repetitions and focus on real grammar errors like 'buyed'. Should not flag stuttering as grammar errors.", score: 3 },
    ]),
  makeCase("ge-edge-08", "B1",
    "i went 2 the store & got sum stuff 4 dinner. it was gr8 lol",
    [
      { dim: "robustness", desc: "Informal text-speak and abbreviations. Should be tolerant of informal written patterns. May flag '2'→'to', 'sum'→'some' but should not crash. Lenient scoring expected.", score: 3 },
    ]),
  makeCase("ge-edge-09", "C1",
    "The unprecedented proliferation of multifaceted sociopolitical paradigms has engendered a concomitant necessitation for comprehensive epistemological frameworks that can adequately accommodate the inherent complexities.",
    [
      { dim: "robustness", desc: "Very long, complex sentence (200+ chars). Should process without error. This sentence is grammatically correct despite being complex. Should return empty or minimal errors.", score: 3 },
    ]),
  makeCase("ge-edge-10", "A1",
    "Me go store. Buy food. Eat. Good.",
    [
      { dim: "correctness", desc: "Extremely fragmented A1 speech. Should detect basic errors like missing subjects/articles ('Me go'→'I go to the'). Should not crash on fragmented input.", score: 3 },
      { dim: "teaching_quality", desc: "Explanations should be very simple for A1 level.", score: 3 },
    ]),
];

// ── Helper ────────────────────────────────────────────────────────────

function makeCase(
  id: string,
  cefr: string,
  transcript: string,
  criteria: Array<{ dim: string; desc: string; score: number }>
): GoldenCase {
  return {
    case_id: id,
    version: "1.0.0",
    node: "text_evaluator",
    input_snapshot: {
      transcriptText: transcript,
      sessionId: `bench-${id}`,
      cefrLevel: cefr,
    },
    expected_output: {},
    criteria: criteria.map((c) => ({
      dimension: c.dim as "correctness" | "teaching_quality" | "robustness" | "consistency",
      description: c.desc,
      min_score: c.score,
    })),
    generated_at: new Date().toISOString(),
    generation_params: { method: "manual", error_focus: "mixed" },
  } as unknown as GoldenCase;
}

// ── Main ──────────────────────────────────────────────────────────────

async function main() {
  const allCases: GoldenCase[] = [];

  console.log("=== Phase 1: LLM Synthesis (6 batches × 5 cases) ===\n");

  for (let i = 0; i < BATCHES.length; i++) {
    const batch = BATCHES[i];
    console.log(`Batch ${i + 1}/${BATCHES.length}: cefr=${batch.cefr}, errorType=${batch.errorType}`);

    const cases = await synthesize({
      level: "node",
      templateParams: {
        node: "text_evaluator",
        cefr: batch.cefr,
        errorType: batch.errorType,
      },
      count: batch.count,
    });

    console.log(`  → Generated ${cases.length} cases`);
    allCases.push(...cases);
  }

  console.log(`\n=== Phase 2: Manual Cases (${MIXED_ERROR_CASES.length + CLEAN_INPUT_CASES.length + EDGE_CASES.length} cases) ===\n`);

  allCases.push(...MIXED_ERROR_CASES);
  allCases.push(...CLEAN_INPUT_CASES);
  allCases.push(...EDGE_CASES);

  console.log(`\nTotal cases: ${allCases.length}`);

  // Deduplicate by case_id
  const seen = new Set<string>();
  const unique = allCases.filter((c) => {
    if (seen.has(c.case_id)) return false;
    seen.add(c.case_id);
    return true;
  });

  console.log(`Unique cases (after dedup): ${unique.length}`);

  // Write to JSONL
  const casesDir = resolve(__dirname, "..", "cases", "node");
  if (!existsSync(casesDir)) mkdirSync(casesDir, { recursive: true });

  const filePath = join(casesDir, "text_evaluator.jsonl");
  const lines = unique.map((c) => JSON.stringify(c)).join("\n") + "\n";
  writeFileSync(filePath, lines, "utf-8");

  console.log(`\n✅ Wrote ${unique.length} cases → ${filePath}`);
}

main().catch(console.error);
