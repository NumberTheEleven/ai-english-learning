# CEFR-Level Differentiated Teaching — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement CEFR-level differentiated error correction and teaching strategies across text-evaluator, teaching-engine, type system, and benchmark golden cases.

**Architecture:** Add CEFR constraint sections to both system prompts (text-evaluator + teaching-engine), extend the CefrLevel type to include C2, propagate CEFR through the teaching-engine context builder, and rewrite benchmark golden case criteria to validate per-level differentiation.

**Tech Stack:** TypeScript, LangGraph, Drizzle ORM (PostgreSQL), DeepSeek LLM, JSONL golden cases

**Prerequisite discovery:** The `demo/benchmarks/` CLI imports from `demo/src/lib/agents/nodes/` which no longer exists on disk (production code is in `mvp/server/src/agents/nodes/`). The benchmark framework needs its import paths updated. Task 7 handles this.

---

### Task 1: Extend CefrLevel type to include C2

**Files:**
- Modify: `mvp/shared/src/types/index.ts:7`
- Modify: `mvp/server/src/db/schema.ts:5`

- [ ] **Step 1: Add C2 to shared type**

Edit `mvp/shared/src/types/index.ts`, line 7:

```diff
- export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1";
+ export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
```

- [ ] **Step 2: Add C2 to DB enum**

Edit `mvp/server/src/db/schema.ts`, line 5:

```diff
- export const cefrLevelEnum = pgEnum("cefr_level", ["A1", "A2", "B1", "B2", "C1"]);
+ export const cefrLevelEnum = pgEnum("cefr_level", ["A1", "A2", "B1", "B2", "C1", "C2"]);
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd mvp/server && npx tsc --noEmit 2>&1 | head -20`
Expected: No new errors related to CefrLevel. Existing errors (if any) are unchanged.

- [ ] **Step 4: Commit**

```bash
git add mvp/shared/src/types/index.ts mvp/server/src/db/schema.ts
git commit -m "feat: extend CefrLevel type and DB enum to include C2"
```

---

### Task 2: Add CEFR constraints to text-evaluator system prompt

**Files:**
- Modify: `mvp/server/src/prompts/text-evaluator.system.ts`

- [ ] **Step 1: Insert CEFR constraints after "## Rules" header and before rule 1**

Replace the content of `TEXT_EVALUATOR_SYSTEM_PROMPT` with the updated version. The const declaration stays the same; only the template literal body changes.

**Old (lines 7-9):**
```ts
## Rules

1. **Max 5 errors per turn.** Pick the most important ones...
```

**New — insert after `## Rules` and before rule 1:**
```ts
## Rules

## CEFR Level Constraints

Adapt your error detection behavior to the learner's CEFR level (A1-C2):

**A1 (Beginner) — Max 2 errors.** Only flag errors that block communication. Use simple Chinese explanations (e.g., "过去式" not "一般过去时"). Every correction MUST end with encouragement (e.g., "没关系，继续加油！"). Tolerable: articles, prepositions, singular/plural — do NOT flag these unless repeated ≥3 times.

**A2 (Elementary) — Max 2 errors.** Focus on structural errors (tense, SVA, word order). Chinese explanations with basic grammar terms (e.g., "第三人称单数"). End with positive reinforcement. Tolerable: articles, occasional prepositions.

**B1 (Intermediate) — Max 2 errors.** Focus on recurring pattern errors. English explanations preferred; Chinese only for complex concepts. Neutral, conversational tone. Tolerable: occasional prepositions.

**B2 (Upper-Intermediate) — Max 1 error.** Focus on persistent patterns and unnatural expressions. English-only explanations. Guide self-correction rather than giving the answer directly (e.g., hint at the error area first). Few errors are tolerable — flag pattern-based issues.

**C1/C2 (Advanced) — Max 1 error.** Only flag register/style violations, idiomatic precision, and rhetorical accuracy. English-only, minimal explanations. Peer-like tone — never lecture. Almost nothing is tolerable at this level; focus on nuance and native-like expression.

1. **Max 5 errors per turn.** Pick the most important ones. If there are more than 5, choose the errors that most affect clarity or communication.
```

- [ ] **Step 2: Update rule 1 to note CEFR override**

Rule 1 currently says "Max 5 errors per turn." It should reference the CEFR constraints which take precedence:

```diff
- 1. **Max 5 errors per turn.** Pick the most important ones. If there are more than 5, choose the errors that most affect clarity or communication.
+ 1. **Error count limits** — The CEFR Level Constraints above set per-level max error counts (A1-B1: 2, B2+: 1). These override the global cap of 5. Pick the most impactful errors for the learner's level.
```

- [ ] **Step 3: Verify no syntax errors**

Run: `cd mvp/server && npx tsc --noEmit src/prompts/text-evaluator.system.ts 2>&1`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add mvp/server/src/prompts/text-evaluator.system.ts
git commit -m "feat: add CEFR level constraints to text-evaluator system prompt"
```

---

### Task 3: Add CEFR adaptation to teaching-engine system prompt

**Files:**
- Modify: `mvp/server/src/prompts/teaching-engine.system.ts`

- [ ] **Step 1: Insert CEFR adaptation section before "## Decision Logic"**

In `TEACHING_ENGINE_SYSTEM_PROMPT`, insert after "## Decision Logic" header and before the first rule:

**Old (lines 14-21):**
```ts
## Decision Logic

- If user asks a question → answer_question (highest priority)
- If text evaluator found errors AND agenda phase is "core" → active_correction
- If expression is correct but evaluator flagged "unnatural_expression" → expression_upgrade
- If user response is ≤10 words OR agenda has uncovered topics → follow_up_question
- During "warmup" phase: prefer follow_up_question, be gentle with corrections
- During "wrapup" phase: prefer follow_up_question, summarize learning
```

**New:**
```ts
## Decision Logic

## CEFR Level Adaptation

Your strategy selection MUST be weighted by the learner's CEFR level:

**A1/A2 — Encouragement-first:**
- active_correction: ONLY during "core" phase. Corrections must be gentle, in Chinese, and end with praise. Never correct during warmup or wrapup.
- expression_upgrade: Do NOT trigger. A1/A2 learners need structural correctness, not stylistic refinement.
- follow_up_question: Default strategy. Keep the learner talking. Ask simple, direct questions.
- When in doubt between correction and follow-up → choose follow_up_question.

**B1/B2 — Balanced:**
- active_correction: Trigger during "core" phase for pattern errors (≥2 same-type errors). English explanations.
- expression_upgrade: Trigger when evaluator flags "unnatural_expression". Suggest more natural alternatives.
- follow_up_question: Use to deepen discussion, not just to fill silence.
- B2 specifically: Guide self-correction. Hint at the error area rather than giving the answer directly.

**C1/C2 — Refinement-only:**
- expression_upgrade: Default strategy. Focus on register, style, idiomatic precision.
- active_correction: ONLY for clear register/style violations. Never for minor grammar slips.
- follow_up_question: Use sparingly. Let the student lead the conversation.
- Tone: Peer-like discussion, not teacher-student. Minimal, precise feedback.

**All levels:**
- answer_question: Always highest priority, regardless of CEFR level.
- If ASR confidence < 0.5, prefer follow_up_question over any correction strategy.

- If user asks a question → answer_question (highest priority)
- If text evaluator found errors AND agenda phase is "core" → consider CEFR adaptation above before choosing active_correction
- If expression is correct but evaluator flagged "unnatural_expression" → expression_upgrade (B1+ only)
- If user response is ≤10 words OR agenda has uncovered topics → follow_up_question
- During "warmup" phase: prefer follow_up_question; A1/A2: no corrections during warmup
- During "wrapup" phase: prefer follow_up_question, summarize learning
```

- [ ] **Step 2: Verify no syntax errors**

Run: `cd mvp/server && npx tsc --noEmit src/prompts/teaching-engine.system.ts 2>&1`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add mvp/server/src/prompts/teaching-engine.system.ts
git commit -m "feat: add CEFR level adaptation to teaching-engine system prompt"
```

---

### Task 4: Verify teaching-engine node already passes CEFR

**Files:**
- Verify: `mvp/server/src/agents/nodes/teaching-engine.node.ts:99`

- [ ] **Step 1: Confirm cefrLevel is in context**

The `buildContextMessage` function at line 99 already includes:
```ts
parts.push(`CEFR Level: ${ctx.cefrLevel}`);
```

And the caller at line 35 passes `cefrLevel: sessionMeta.cefrLevel`.

No code changes needed. This task is verification-only.

- [ ] **Step 2: Verify the context message construction produces complete CEFR info**

Run a quick TypeScript check:
```bash
cd mvp/server && npx tsc --noEmit src/agents/nodes/teaching-engine.node.ts 2>&1 | head -10
```
Expected: No new errors.

- [ ] **Step 3: Document completion**

This node already passes CEFR correctly. Mark as complete without code changes.

---

### Task 5: Rewrite benchmark golden case criteria per CEFR

**Files:**
- Modify: `demo/benchmarks/cases/node/grammar_evaluator.jsonl`

- [ ] **Step 1: Read current 40 cases and classify by CEFR**

```bash
cd demo && node -e "
const fs=require('fs');
const lines=fs.readFileSync('benchmarks/cases/node/grammar_evaluator.jsonl','utf8').trim().split('\n');
const cases=lines.map(JSON.parse);
const byCefr={};
cases.forEach(c=>{
  const lvl=(c.input_snapshot.cefrLevel||'unknown');
  if(!byCefr[lvl])byCefr[lvl]=[];
  byCefr[lvl].push(c.case_id);
});
Object.keys(byCefr).sort().forEach(k=>console.log(k+': '+byCefr[k].length));
"
```

Expected output shows distribution: A1=7, A2=8, B1=14, B2=5, C1=2, unknown=4

- [ ] **Step 2: Replace teaching_quality criteria with CEFR-specific versions**

For every case that has a `teaching_quality` criterion, replace the generic description with the CEFR-specific version from the table below. Write a Node script to do the bulk replacement:

```js
// save as demo/benchmarks/scripts/update-cefr-criteria.js
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'cases', 'node', 'grammar_evaluator.jsonl');
const lines = fs.readFileSync(filePath, 'utf8').trim().split('\n');
const cases = lines.map(JSON.parse);

const TEACHING_QUALITY_BY_CEFR = {
  A1: 'Explanation must be in simple Chinese with basic terms (e.g., "过去式" not "一般过去时"). Every correction MUST include encouragement. One teaching point per turn.',
  A2: 'Explanation in Chinese with basic grammar terms (e.g., "第三人称单数"). Must include positive reinforcement. Tolerable minor errors (articles) should not be flagged.',
  B1: 'English explanations preferred; Chinese only for complex concepts. Neutral tone. Focus on recurring pattern errors, not one-off slips.',
  B2: 'English-only explanation. Guide self-correction — hint at the error area rather than giving the answer directly. Focus on persistent patterns and unnatural expressions.',
  C1: 'English-only, minimal explanation. Peer-like tone, never lecturing. Only flag register/style/idiomatic precision. Must not flag minor grammar slips.',
};

const CORRECTNESS_BY_CEFR = {
  A1: 'Only errors that block communication should be flagged. Articles, prepositions, and singular/plural are tolerable unless repeated ≥3 times. Must include encouragement.',
  A2: 'Focus on structural errors (tense, SVA, word order). Articles and prepositions are tolerable. Must be constructive, not critical.',
  B1: 'Detect recurring pattern errors. Occasional preposition slips are tolerable. Focus on errors that affect clarity.',
  B2: 'Detect persistent patterns and unnatural expressions. Few errors are tolerable. Flag only pattern-based issues, not isolated slips.',
  C1: 'Only flag register/style violations, idiomatic imprecision, and rhetorical inaccuracy. Minor grammar slips must NOT be flagged. Peer-like tone.',
};

cases.forEach(c => {
  const lvl = (c.input_snapshot.cefrLevel || 'B1');
  c.criteria = c.criteria.map(cr => {
    if (cr.dimension === 'teaching_quality' && TEACHING_QUALITY_BY_CEFR[lvl]) {
      return { ...cr, description: TEACHING_QUALITY_BY_CEFR[lvl] };
    }
    if (cr.dimension === 'correctness' && CORRECTNESS_BY_CEFR[lvl] && !cr.description.includes('CEFR')) {
      return { ...cr, description: CORRECTNESS_BY_CEFR[lvl] };
    }
    return cr;
  });
});

const output = cases.map(c => JSON.stringify(c)).join('\n') + '\n';
fs.writeFileSync(filePath, output, 'utf8');
console.log(`Updated ${cases.length} cases`);
```

- [ ] **Step 3: Run the update script**

```bash
cd demo && node benchmarks/scripts/update-cefr-criteria.js
```

Expected: `Updated 40 cases`

- [ ] **Step 4: Commit**

```bash
git add demo/benchmarks/scripts/update-cefr-criteria.js demo/benchmarks/cases/node/grammar_evaluator.jsonl
git commit -m "feat: rewrite benchmark criteria with CEFR-specific expectations"
```

---

### Task 6: Add cross-level and supplementary cases

**Files:**
- Modify: `demo/benchmarks/cases/node/grammar_evaluator.jsonl`
- Create: `demo/benchmarks/scripts/add-cross-level-cases.js`

- [ ] **Step 1: Create the case generation script**

```js
// save as demo/benchmarks/scripts/add-cross-level-cases.js
const fs = require('fs');
const path = require('path');

const now = new Date().toISOString();

// Cross-level: same sentence, different CEFR levels → different expected behavior
const SENTENCES = [
  {
    id: "ge-cross-very",
    input: "I very like this movie.",
    levels: {
      A1: { errors: [{ type: "unnatural_expression", original: "very like", correction: "really like", explanation_zh: "表达'非常喜欢'应该说 'I really like'，不是 'I very like'。没关系，这是很常见的错误！继续加油！" }] },
      B1: { errors: [{ type: "unnatural_expression", original: "very like", correction: "really like", explanation_zh: "'very' 不能直接修饰动词 'like'，应该用 'really like' 或 'like ... very much'。" }] },
      C1: { errors: [] }, // C1: 可能视为 slip 不纠
    },
    criteria: {
      A1: [
        { dimension: "correctness", description: "A1: Must flag unnatural_expression with simple Chinese + encouragement.", min_score: 4 },
        { dimension: "teaching_quality", description: "A1: Chinese explanation with basic terms and explicit encouragement.", min_score: 3 },
      ],
      B1: [
        { dimension: "correctness", description: "B1: Must flag the error with English-preferred explanation. Neutral tone.", min_score: 4 },
        { dimension: "teaching_quality", description: "B1: English explanation preferred. No excessive praise needed.", min_score: 3 },
      ],
      C1: [
        { dimension: "correctness", description: "C1: May or may not flag — this is a tolerance test. If flagged should be peer-like.", min_score: 3 },
        { dimension: "teaching_quality", description: "C1: If flagged, must be English-only, minimal, peer-like tone.", min_score: 3 },
      ],
    },
  },
  {
    id: "ge-cross-gonna",
    input: "I'm gonna go to the store.",
    levels: {
      A1: { errors: [] }, // A1: 鼓励开口，不纠口语化表达
      A2: { errors: [] }, // A2: 仍然不纠
      B2: { errors: [{ type: "unnatural_expression", original: "gonna", correction: "going to", explanation_zh: "Spoken informal 'gonna' should be 'going to' in more formal contexts." }] },
      C1: { errors: [{ type: "unnatural_expression", original: "gonna", correction: "going to", explanation_zh: "In formal or professional contexts, avoid contracted forms like 'gonna'. Use 'going to'." }] },
    },
    criteria: {
      A1: [
        { dimension: "correctness", description: "A1: Must NOT flag 'gonna'. At A1, encouraging any output matters more than formality.", min_score: 4 },
      ],
      A2: [
        { dimension: "correctness", description: "A2: Should NOT flag 'gonna'. Informal spoken forms are acceptable at this level.", min_score: 4 },
      ],
      B2: [
        { dimension: "correctness", description: "B2: Should flag 'gonna' as unnatural_expression, guiding toward formal usage.", min_score: 4 },
        { dimension: "teaching_quality", description: "B2: English explanation. Guide self-correction rather than direct answer.", min_score: 3 },
      ],
      C1: [
        { dimension: "correctness", description: "C1: Must flag register violation. C1 students should use context-appropriate language.", min_score: 4 },
        { dimension: "teaching_quality", description: "C1: Minimal English, peer-like. Mention context (formal vs informal).", min_score: 3 },
      ],
    },
  },
  {
    id: "ge-cross-plural",
    input: "I have three apple.",
    levels: {
      A1: { errors: [] }, // A1: 单复数可容忍
      A2: { errors: [{ type: "grammar", original: "three apple", correction: "three apples", explanation_zh: "复数 'three' 后面的可数名词要加 s。" }] },
      C1: { errors: [{ type: "grammar", original: "three apple", correction: "three apples", explanation_zh: "Basic plural agreement error — should not occur at this level." }] },
    },
    criteria: {
      A1: [
        { dimension: "correctness", description: "A1: May or may not flag. Plural errors are tolerable at A1 — this tests tolerance.", min_score: 3 },
      ],
      A2: [
        { dimension: "correctness", description: "A2: Should flag the plural error with a clear, simple explanation.", min_score: 4 },
      ],
      C1: [
        { dimension: "correctness", description: "C1: Must flag this error. At C1, basic number agreement errors are unacceptable.", min_score: 4 },
      ],
    },
  },
];

function makeCase(baseId, cefr, transcript, expectedErrors, criteria) {
  return {
    case_id: `${baseId}-${cefr}`,
    version: "1.0.0",
    node: "grammar_evaluator",
    input_snapshot: { transcriptText: transcript, sessionId: `bench-${baseId}-${cefr}`, cefrLevel: cefr },
    expected_output: expectedErrors,
    criteria: criteria.map(c => ({ dimension: c.dimension, description: c.description, min_score: c.min_score })),
    generated_at: now,
    generation_params: { method: "manual", error_focus: "cross-level" },
  };
}

// Generate all cross-level cases
const newCases = [];
SENTENCES.forEach(s => {
  Object.keys(s.levels).forEach(lvl => {
    if (s.criteria[lvl]) {
      const c = s.levels[lvl];
      newCases.push(makeCase(s.id, lvl, s.input, c, s.criteria[lvl]));
    }
  });
});

// Append to existing file
const filePath = path.join(__dirname, '..', 'cases', 'node', 'grammar_evaluator.jsonl');
const existing = fs.readFileSync(filePath, 'utf8').trim();
const output = existing + '\n' + newCases.map(c => JSON.stringify(c)).join('\n') + '\n';
fs.writeFileSync(filePath, output, 'utf8');
console.log(`Added ${newCases.length} cross-level cases`);
console.log(newCases.map(c => c.case_id).join(', '));
```

- [ ] **Step 2: Run the script**

```bash
cd demo && node benchmarks/scripts/add-cross-level-cases.js
```

Expected: `Added 12 cross-level cases` then lists the case IDs.

- [ ] **Step 3: Commit**

```bash
git add demo/benchmarks/scripts/add-cross-level-cases.js demo/benchmarks/cases/node/grammar_evaluator.jsonl
git commit -m "feat: add 12 cross-level CEFR comparison cases"
```

---

### Task 7: Fix benchmark CLI import paths for current project structure

**Files:**
- Modify: `demo/benchmarks/cli.ts:16-22`

- [ ] **Step 1: Update imports to point to mvp/ code**

The benchmark CLI currently imports from `../src/lib/agents/nodes/` which no longer exists. The production nodes are in `mvp/server/src/agents/nodes/`.

Update the import paths in `demo/benchmarks/cli.ts` lines 16-22:

```diff
- import { orchestratorNode } from "../src/lib/agents/nodes/orchestrator.node";
- import { conversationAgentNode } from "../src/lib/agents/nodes/conversation-agent.node";
- import { guardAgentNode } from "../src/lib/agents/nodes/guard-agent.node";
- import { sendResponseNode } from "../src/lib/agents/nodes/send-response.node";
- import { pronunciationEvaluatorNode } from "../src/lib/agents/nodes/pronunciation-evaluator.node";
- import { grammarEvaluatorNode } from "../src/lib/agents/nodes/grammar-evaluator.node";
- import { learnerProfilingNode } from "../src/lib/agents/nodes/learner-profiling.node";
+ import { textEvaluatorNode } from "../../mvp/server/src/agents/nodes/text-evaluator.node";
+ import { teachingEngineNode } from "../../mvp/server/src/agents/nodes/teaching-engine.node";
+ import { pronunciationEvaluatorNode } from "../../mvp/server/src/agents/nodes/pronunciation-evaluator.node";
+ import { conversationTutorNode } from "../../mvp/server/src/agents/nodes/conversation-tutor.node";
+ import { safetyGuardNode } from "../../mvp/server/src/agents/nodes/safety-guard.node";
+ import { promptAssemblyNode } from "../../mvp/server/src/agents/nodes/prompt-assembly.node";
```

Note: The actual node names and exports in `mvp/server/src/agents/nodes/` differ from the old demo/ structure. We need to verify the exact exports before finalizing.

- [ ] **Step 2: Update NODE_FNS map**

```diff
const NODE_FNS: Record<string, (input: Record<string, unknown>) => Promise<Record<string, unknown>>> = {
-  orchestrator: (input) => orchestratorNode(input as any),
-  conversation_agent: (input) => conversationAgentNode(input as any),
-  guard_agent: (input) => guardAgentNode(input as any),
-  send_response: (input) => sendResponseNode(input as any),
-  pronunciation_evaluator: (input) => pronunciationEvaluatorNode(input as any),
-  grammar_evaluator: (input) => grammarEvaluatorNode(input as any),
-  learner_profiling: (input) => learnerProfilingNode(input as any),
+  text_evaluator: (input) => textEvaluatorNode(input as any),
+  teaching_engine: (input) => teachingEngineNode(input as any),
+  pronunciation_evaluator: (input) => pronunciationEvaluatorNode(input as any),
+  conversation_tutor: (input) => conversationTutorNode(input as any),
+  safety_guard: (input) => safetyGuardNode(input as any),
+  prompt_assembly: (input) => promptAssemblyNode(input as any),
};
```

- [ ] **Step 3: Update golden case node names**

All existing golden cases have `"node": "grammar_evaluator"`. The node name in the mvp/ codebase is `text_evaluator`. Update all cases:

```bash
cd demo && node -e "
const fs=require('fs');
const fp='benchmarks/cases/node/grammar_evaluator.jsonl';
let content=fs.readFileSync(fp,'utf8');
content=content.replace(/\"grammar_evaluator\"/g,'\"text_evaluator\"');
fs.writeFileSync(fp,content,'utf8');
console.log('Done');
"
```

- [ ] **Step 4: Rename the golden case file**

```bash
cd demo && mv benchmarks/cases/node/grammar_evaluator.jsonl benchmarks/cases/node/text_evaluator.jsonl
```

- [ ] **Step 5: Verify the CLI can parse the updated cases**

```bash
cd demo && npx tsx benchmarks/cli.ts run --level=node --node=text_evaluator --max-concurrency=1 2>&1 | head -30
```

- [ ] **Step 6: Commit**

```bash
git add demo/benchmarks/cli.ts demo/benchmarks/cases/node/
git commit -m "fix: update benchmark CLI imports and case names for mvp/ project structure"
```

---

### Task 8: Run full benchmark and validate CEFR differentiation

**Files:**
- Output: `demo/benchmarks/reports/`

- [ ] **Step 1: Run benchmark on all cases**

```bash
cd demo && npx tsx benchmarks/cli.ts run --level=node --node=text_evaluator --max-concurrency=2
```

Expected: Benchmark runs on ~52 cases (40 base + 12 new). Cross-level cases should show differentiated behavior.

- [ ] **Step 2: Check cross-level case results specifically**

Verify that same-input-different-CEFR cases produce different scores:

```bash
cd demo && node -e "
const fs=require('fs');
const files=fs.readdirSync('benchmarks/reports').filter(f=>f.startsWith('result-')).sort().reverse();
const r=JSON.parse(fs.readFileSync('benchmarks/reports/'+files[0],'utf8'));
const cross=r.results.filter(c=>c.case_id.startsWith('ge-cross-'));
cross.forEach(c=>console.log(c.case_id, c.passed ? 'PASS' : 'FAIL', JSON.stringify(c.judge_results.map(j=>({dim:j.dimension,score:j.score})))));
"
```

- [ ] **Step 3: Generate HTML report**

```bash
cd demo && npx tsx benchmarks/cli.ts report
```

- [ ] **Step 4: Commit results (if passing)**

```bash
git add demo/benchmarks/reports/
git commit -m "bench: CEFR-differentiated benchmark results"
```

---

### Task 9: Code review and cleanup

**Files:**
- All modified files

- [ ] **Step 1: Verify no prompt regression**

Check that the text-evaluator and teaching-engine prompts still contain all original rules (the CEFR sections are additive, not replacement).

- [ ] **Step 2: Check TypeScript compilation across all touched files**

```bash
cd mvp/server && npx tsc --noEmit 2>&1 | tail -20
```

- [ ] **Step 3: Remove temporary scripts if needed**

The `update-cefr-criteria.js` and `add-cross-level-cases.js` scripts are one-off generation tools. They should be kept for reproducibility.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: final cleanup for CEFR differentiation implementation"
```
