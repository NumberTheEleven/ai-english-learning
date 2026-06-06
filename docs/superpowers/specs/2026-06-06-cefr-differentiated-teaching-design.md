# CEFR-Level Differentiated Teaching Strategy — Design Spec

**Date:** 2026-06-06  
**Status:** approved  
**Scope:** text-evaluator, teaching-engine, benchmark golden cases, type system

---

## 1. Problem Statement

The current English tutoring system treats all learners identically regardless of CEFR proficiency level. A1 beginners and C1 advanced learners receive the same error correction strategy, the same teaching tone, and the same evaluation criteria. This is pedagogically inappropriate:

- A1 learners need simple Chinese explanations, strong encouragement, and correction only for communication-blocking errors
- C1 learners need subtle, peer-like feedback focused on register, style, and idiomatic precision

Additionally, the C2 level is entirely absent from the type system.

---

## 2. Research Summary

Industry research (Aljiafreh & Lantolf 1994; Fincham & Arronte Alvarez 2024; CEFR-aligned systems including ELSA Speak and Duolingo) converges on these findings:

1. **Graduated Feedback Ladder** — three tiers from implicit (prompt self-correction) to explicit (direct metalinguistic explanation), mapped to CEFR levels
2. **Correction rate decreases with proficiency** — ~60-70% for A1-A2, ~40-50% for B1-B2, ~20-30% for C1+ (counter-intuitive: high-level learners need fewer, more targeted corrections)
3. **Meaning-first principle** — acknowledge the learner's intended message before correcting; corrections must not disrupt conversational flow
4. **Explanation language shifts** — native language (Chinese) for A1-A2, target language (English) for B1+

---

## 3. CEFR-Level Strategy Parameters

### 3.1 Core Parameters

| Parameter | A1 | A2 | B1 | B2 | C1 |
|-----------|----|----|----|----|----|
| Max corrections per turn | 2 | 2 | 2 | 1 | 1 |
| Correction rate target | 60-70% | 50-60% | 40-50% | 20-30% | 20-30% |
| Feedback tier | Level 3 (explicit) | Level 2-3 | Level 1-2 | Level 1 (implicit) | Level 1 |
| Explanation language | zh-CN | zh-CN primary | EN primary | EN only | EN only, minimal |
| Encouragement tone | Strong (praise every correction) | Moderate | Neutral | Peer-like | Peer-like |
| Register/style correction | No | No | No | Optional | Yes |

### 3.2 Error Priority Matrix

Same error, different treatment by CEFR level:

| Error | A1 | A2 | B1 | B2 | C1 |
|-------|----|----|----|----|----|
| "He go to school" (SVA) | Correct — fundamental grammar | Correct | Ignore (slip) | Ignore | Ignore |
| "I am interesting in music" (collocation) | Ignore | Correct | Correct | Correct | Correct |
| "gonna/wanna" (informal) | Ignore | Ignore | Ignore | Correct | Correct |
| Missing articles | Ignore | Ignore | Ignore | Correct (pattern) | Correct |
| "The data shows" vs "show" (formal) | Ignore | Ignore | Ignore | Ignore (both valid) | Correct (register) |

### 3.3 Teaching Engine Strategy Weights

| Strategy | A1 | A2 | B1 | B2 | C1 |
|----------|----|----|----|----|----|
| active_correction | Core phase only, gentle | Core phase | Core phase | Core, ≥2 pattern errors | Rarely trigger |
| expression_upgrade | Never | Never | Optional | Frequent | Default strategy |
| follow_up_question | Default (encourage output) | Frequent | Moderate | Moderate | Rare (student-led) |
| answer_question | Always top priority | Same | Same | Same | Same |

---

## 4. Implementation Plan

### 4.1 System Prompts

**text-evaluator.system.ts** — Add `## CEFR Level Constraints` section:
- Per-level max error count
- Per-level error tolerance rules
- Per-level explanation language
- Per-level tone guidance

**teaching-engine.system.ts** — Add `## CEFR Level Adaptation` section:
- Per-level strategy selection logic
- CEFR-gated correction triggers
- Warmup/wrapup behavior by level

### 4.2 Node Changes

**teaching-engine.node.ts** — Ensure `sessionMeta.cefrLevel` is passed in the context to the LLM.

### 4.3 Type System

**shared/types/index.ts** — Extend `CefrLevel` to include `"C2"`.

**DB schema** — Extend `cefr_level` enum to include `"C2"`.

### 4.4 Benchmark Golden Cases

| Change | Count | Description |
|--------|-------|-------------|
| Criteria rewrite | ~25 | Update `teaching_quality` criteria descriptions to be CEFR-specific |
| B2 supplement | +3 | Register/style edge cases |
| C1 supplement | +5 | Idiomaticity, rhetorical precision, formal register |
| Cross-level cases | +9 | 3 sentences × 3 CEFR levels — same input, different expected behavior |
| **Target total** | **~57** | Up from 40 |

### 4.5 Verification

Run full benchmark with CEFR-adapted Judge criteria. Expected outcome: cross-level cases must show differentiated behavior — the same sentence at A1 vs C1 should trigger different corrections and different teaching tone.

---

## 5. Out of Scope

| Item | Reason |
|------|--------|
| conversation-tutor CEFR overhaul | Already has basic CEFR constraints (A2-C1), defer to separate cycle |
| pronunciation-evaluator CEFR | Requires phonetics-domain analysis, separate cycle |
| C2 content (seeds, courses) | Subsequent effort |
| Frontend CEFR UI adaptation | Backend-only this cycle |
| Spaced repetition | Separate feature (1d/3d/7d/21d error re-exposure) |

---

## 6. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| v1.0 | 2026-06-06 | BDD Framework | Initial design |
