# Development Tasks

> Generated: 2026-05-29
> Source: /devflow:implement
> Based on: devflow/requirements.md + devflow/design.md

---

## Phase 1: Infrastructure (parallelizable)

### T-001: Project Scaffold ✅
**Status:** done
**Covers:** R-001
**Complexity:** low
**Depends On:** none
**Files:**
- `package.json` — dependencies (next, react, tailwind, shadcn/ui, drizzle)
- `tsconfig.json` — strict mode config
- `next.config.ts` — Next.js config
- `tailwind.config.ts` — Tailwind + shadcn theme
- `src/app/layout.tsx` — root layout with LiveKitProvider + Toaster
- `src/app/page.tsx` — landing page with hero, features, scenarios
- `src/app/globals.css` — shadcn/ui + custom theme
- `src/lib/utils.ts` — cn() utility
- `src/components/ui/*.tsx` — button, card, scroll-area, avatar, badge, separator, sonner
- `components.json` — shadcn/ui config

### T-002: Database Schema + Drizzle ORM ✅
**Status:** done
**Covers:** R-002
**Complexity:** medium
**Depends On:** none
**Files:**
- `src/db/schema.ts` — 6 tables Drizzle schema with relations
- `src/db/index.ts` — DB connection + client
- `drizzle.config.ts` — Drizzle config (postgresql dialect)
- `src/lib/types/db.ts` — TypeScript types derived from schema
- `.env.local` — DATABASE_URL

---

## Phase 2: Core Platform (deps on Phase 1)

### T-003: LiveKit Integration ✅
**Status:** done
**Covers:** R-003
**Complexity:** medium
**Depends On:** T-001
**Files:**
- `src/lib/livekit/token-service.ts` — token generation (async toJwt)
- `src/lib/livekit/room-config.ts` — room options with AudioPresets.speech
- `src/hooks/useLiveKitRoom.ts` — room connection hook
- `src/components/livekit/LiveKitProvider.tsx` — context provider
- `src/app/api/livekit/token/route.ts` — POST token API endpoint

### T-004: LangGraph StateGraph Orchestrator ✅
**Status:** done
**Covers:** R-005
**Complexity:** high
**Depends On:** T-001
**Files:**
- `src/lib/agents/state.ts` — LearnerState with 19 Annotation fields
- `src/lib/agents/graph.ts` — StateGraph with 7 nodes + routing + MemorySaver
- `src/lib/agents/orchestrator.ts` — runConversationTurn() + completeSession()
- `src/lib/agents/nodes/orchestrator.node.ts` — entry node
- `src/lib/agents/nodes/conversation-agent.node.ts` — CEFR-constrained prompt builder
- `src/lib/agents/nodes/guard-agent.node.ts` — content safety guard (GPT-5.3)
- `src/lib/agents/nodes/pronunciation-evaluator.node.ts` — STUB (Azure integration TBD)
- `src/lib/agents/nodes/grammar-evaluator.node.ts` — STUB (GPT-5.5 integration TBD)
- `src/lib/agents/nodes/learner-profiling.node.ts` — STUB (profiling integration TBD)
- `src/lib/agents/nodes/send-response.node.ts` — async evaluator dispatch

### T-005: External API Adapter Layer ✅
**Status:** done
**Covers:** R-004, R-006, R-008, R-009, R-010, R-011 (cross-cutting)
**Complexity:** medium
**Depends On:** T-001
**Files:**
- `src/lib/adapters/types.ts` — common adapter interfaces
- `src/lib/adapters/claude.adapter.ts` — ClaudeAdapter (ChatAnthropic, structured + streaming)
- `src/lib/adapters/openai.adapter.ts` — OpenAIAdapter (instant/pro tiers, GPT-4o-mini/4o)
- `src/lib/adapters/deepgram.adapter.ts` — DeepgramAdapter (WebSocket streaming, Nova-3)
- `src/lib/adapters/cartesia.adapter.ts` — CartesiaAdapter (Sonic 3 TTS, streaming)
- `src/lib/adapters/azure.adapter.ts` — AzurePronunciationAdapter (assessment API)
- `src/lib/adapters/index.ts` — barrel export

---

## Phase 3: Voice Pipeline (deps on Phase 2)

### T-006: ASR Streaming Pipeline ✅
**Status:** done
**Covers:** R-004 (ASR part)
**Complexity:** high
**Depends On:** T-003, T-005
**Files:**
- `src/lib/pipeline/asr-stream.ts` — ASRStream class (mic → PCM → Deepgram WS)
- `src/hooks/useASR.ts` — React hook for ASR lifecycle
- `src/lib/pipeline/audio-processor.ts` — PCM conversion, resampling
- `src/lib/adapters/deepgram.adapter.ts` — updated with browser apiKey support

### T-007: TTS Streaming Pipeline ✅
**Status:** done
**Covers:** R-004 (TTS part)
**Complexity:** medium
**Depends On:** T-003, T-005
**Files:**
- `src/lib/pipeline/tts-stream.ts` — TTSStream class (Cartesia PCM → AudioBuffer playback)
- `src/hooks/useTTS.ts` — React hook for TTS
- `src/lib/pipeline/audio-player.ts` — chunked audio playback
- `src/lib/adapters/cartesia.adapter.ts` — updated with browser apiKey support

### T-008: Conversation Agent ✅
**Status:** done
**Covers:** R-006
**Complexity:** high
**Depends On:** T-004, T-005
**Files:**
- `src/lib/agents/nodes/conversation-agent.node.ts` — agent node, CEFR-constrained prompt builder
- `src/lib/agents/prompts/conversation.system.ts` — system prompt (conversation + pronunciation modes)
- `src/lib/agents/prompts/cefr-levels.ts` — A1-C1 definitions with vocab/grammar scope
- `src/lib/agents/prompts/scenarios.ts` — 6 scenarios (IELTS, TOEFL, business, daily, interview, custom)

---

## Phase 4: Evaluation Agents (deps on Phase 2, all parallelizable)

### T-009: Pronunciation Evaluator Agent ✅
**Status:** done
**Covers:** R-008
**Complexity:** medium
**Depends On:** T-004, T-005
**Files:**
- `src/lib/agents/nodes/pronunciation-evaluator.node.ts` — builds Azure feedback prompt
- `src/lib/agents/prompts/pronunciation.system.ts` — Chinese feedback template

### T-010: Grammar Evaluator Agent ✅
**Status:** done
**Covers:** R-009
**Complexity:** medium
**Depends On:** T-004, T-005
**Files:**
- `src/lib/agents/nodes/grammar-evaluator.node.ts` — builds grammar evaluation prompt
- `src/lib/agents/prompts/grammar.system.ts` — 7 error types, JSON output format

### T-011: Guard Agent ✅
**Status:** done
**Covers:** R-010
**Complexity:** medium
**Depends On:** T-004, T-005
**Files:**
- `src/lib/agents/nodes/guard-agent.node.ts` — builds guard check context
- `src/lib/agents/prompts/guard.system.ts` — 5 safety categories, fail-open K12 safety

### T-012: Learner Profiling Agent ✅
**Status:** done
**Covers:** R-011
**Complexity:** medium
**Depends On:** T-002, T-004, T-005
**Files:**
- `src/lib/agents/nodes/learner-profiling.node.ts` — builds profiling prompt
- `src/lib/agents/prompts/profiling.system.ts` — vocab/grammar/facts extraction
- `src/lib/profile/profile-store.ts` — DB read/write/merge helpers
- `src/lib/profile/fact-extractor.ts` — OpenAI structured extraction

---

## Phase 5: E2E Integration (deps on Phase 3 + 4)

### T-013: End-to-End Voice Pipeline ✅
**Status:** done
**Covers:** R-007
**Complexity:** high
**Depends On:** T-006, T-007, T-008, T-009, T-010, T-011, T-012
**Files:**
- `src/lib/pipeline/e2e-pipeline.ts` — full pipeline (ASR → Agent → Guard → TTS loop)
- `src/hooks/useConversation.ts` — conversation state hook
- `src/app/api/conversation/route.ts` — POST + DELETE with auth placeholder
- `src/lib/pipeline/error-handler.ts` — graceful degradation

### T-014: Voice Chat UI ✅
**Status:** done
**Covers:** R-012
**Complexity:** high
**Depends On:** T-003, T-013
**Files:**
- `src/components/chat/ChatBubble.tsx` — message bubble with interim/highlight support
- `src/components/chat/ChatList.tsx` — scrollable chat list with empty state
- `src/components/chat/MicButton.tsx` — 4-state mic button (idle/listening/processing/disabled)
- `src/components/chat/TranscriptDisplay.tsx` — live interim transcript display
- `src/components/chat/ConnectionStatus.tsx` — LiveKit connection indicator
- `src/components/chat/ChatLayout.tsx` — integrated with useConversation hook
- `src/app/chat/page.tsx` — chat page with scenario support

---

## Phase 6: User-Facing Modes (deps on Phase 5)

### T-015: Free Conversation Mode ✅
**Status:** done
**Covers:** R-013
**Complexity:** high
**Depends On:** T-013, T-014
**Files:**
- `src/features/conversation/FreeTalkPage.tsx` — 3-phase: setup → chat → report
- `src/features/conversation/ScenarioSelector.tsx` — 6 scenario grid
- `src/features/conversation/CEFRSelector.tsx` — A1-C1 level selector
- `src/features/conversation/CustomScenarioForm.tsx` — topic/role/objective form
- `src/features/conversation/SessionReport.tsx` — score bars + grammar summary
- `src/app/conversation/page.tsx` — route

### T-016: Pronunciation Correction Mode ✅
**Status:** done
**Covers:** R-014
**Complexity:** high
**Depends On:** T-009, T-014
**Files:**
- `src/features/pronunciation/PronunciationPage.tsx` — 3-phase: setup → practice → feedback
- `src/features/pronunciation/DifficultySelector.tsx` — easy/medium/hard
- `src/features/pronunciation/ScoreDisplay.tsx` — OverallScoreCard + ScoreDisplay bars
- `src/features/pronunciation/PhonemeHighlight.tsx` — word highlight + error list
- `src/features/pronunciation/ModelAudioPlayer.tsx` — play/pause/replay
- `src/app/pronunciation/page.tsx` — route

---

## Phase 7: Polish (deps on Phase 6)

### T-017: Learning Progress Dashboard ✅
**Status:** done [P1]
**Covers:** R-015
**Complexity:** medium
**Depends On:** T-002, T-012
**Files:**
- `src/features/progress/DashboardPage.tsx` — full dashboard page
- `src/features/progress/ScoreTrendChart.tsx` — recharts LineChart
- `src/features/progress/GrammarDistributionChart.tsx` — recharts BarChart
- `src/features/progress/StatsSummary.tsx` — 4 stat cards
- `src/features/progress/CEFRIndicator.tsx` — A1-C1 progress bar
- `src/app/progress/page.tsx` — route

### T-018: Mobile Adaptation + PWA
**Status:** done [P1]
**Covers:** R-016
**Complexity:** low
**Depends On:** T-014
**Files:**
- `src/app/manifest.ts` — PWA manifest generation
- `public/icons/icon-192.png`, `public/icons/icon-512.png` — PWA icons
- `src/styles/mobile.css` — responsive overrides
- Touch target size adjustments across chat components

---

## Task Dependency Graph

```
Phase 1:  T-001 ─┬─┐
          T-002 ─┘ │
                   │
Phase 2:  T-003 ←──┤ (T-001)
          T-004 ←──┤ (T-001)
          T-005 ←──┘ (T-001)
                   │
Phase 3:  T-006 ←── T-003, T-005
          T-007 ←── T-003, T-005
          T-008 ←── T-004, T-005
                   │
Phase 4:  T-009 ←── T-004, T-005
          T-010 ←── T-004, T-005
          T-011 ←── T-004, T-005
          T-012 ←── T-002, T-004, T-005
                   │
Phase 5:  T-013 ←── T-006 ~ T-012
          T-014 ←── T-003, T-013
                   │
Phase 6:  T-015 ←── T-013, T-014
          T-016 ←── T-009, T-014
                   │
Phase 7:  T-017 ←── T-002, T-012
          T-018 ←── T-014
```

## Parallelization Opportunities

- **Phase 1:** T-001 + T-002 can run in parallel
- **Phase 2:** T-003 + T-004 + T-005 can run in parallel (after T-001)
- **Phase 4:** T-009 + T-010 + T-011 + T-012 all parallel (after Phase 2)
- **Phase 3:** T-006 + T-007 can run in parallel (after T-003, T-005)

---

## Summary

| Phase | Tasks | P0 | P1 |
|---|---|---|---|
| 1. Infrastructure | T-001, T-002 | 2 | 0 |
| 2. Core Platform | T-003, T-004, T-005 | 3 | 0 |
| 3. Voice Pipeline | T-006, T-007, T-008 | 3 | 0 |
| 4. Evaluation Agents | T-009, T-010, T-011, T-012 | 4 | 0 |
| 5. E2E Integration | T-013, T-014 | 2 | 0 |
| 6. User Modes | T-015, T-016 | 2 | 0 |
| 7. Polish | T-017, T-018 | 0 | 2 |
| **Total** | **18** | **16** | **2** |

---

## Phase 8: Test Infrastructure (R-017 ~ R-020)

### T-019: Vitest Configuration
**Status:** done
**Covers:** R-017
**Complexity:** low
**Depends On:** none
**Files:**
- `vitest.config.ts` — Vitest configuration with path alias
- `package.json` — vitest dependency + test scripts

### T-020: Playwright Configuration
**Status:** done
**Covers:** R-018
**Complexity:** low
**Depends On:** none
**Files:**
- `playwright.config.ts` — Playwright config with webServer
- `e2e/` — E2E test directory
- `package.json` — playwright dependency + test:e2e script

### T-021: Mock Helpers & Test Fixtures
**Status:** done
**Covers:** R-019
**Complexity:** low
**Depends On:** T-019
**Files:**
- `src/__tests__/helpers/mock-llm.ts` — createMockLLMResponse
- `src/__tests__/helpers/mock-adapter.ts` — createMockAdapter
- `src/__tests__/helpers/test-state.ts` — createTestLearnerState

### T-022: Test Database Init Scripts
**Status:** done
**Covers:** R-020
**Complexity:** low
**Depends On:** T-021
**Files:**
- `scripts/test-db-setup.ts` — create test DB + run migrations
- `scripts/test-db-seed.ts` — seed test data
- `scripts/test-db-teardown.ts` — cleanup test DB
- `package.json` — test:db:* scripts

---

## Phase 9: API Adapter Contract Tests (R-021 ~ R-026)

### T-023: Cartesia Fix + Contract Tests
**Status:** done
**Covers:** R-021
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/adapters/cartesia.adapter.ts` — fix: upgrade Cartesia-Version to 2026-03-01, model to sonic-3.5
- `src/lib/adapters/__tests__/cartesia.test.ts` — synthesize + stream contract tests

### T-024: Deepgram Contract Tests
**Status:** done
**Covers:** R-022
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/adapters/__tests__/deepgram.test.ts` — WebSocket connection + transcript tests

### T-025: DeepSeek Contract Tests
**Status:** done
**Covers:** R-023
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/adapters/__tests__/deepseek.test.ts` — generate + stream + structured tests

### T-026: Azure Pronunciation Contract Tests
**Status:** done
**Covers:** R-024
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/adapters/__tests__/azure.test.ts` — access token + pronunciation scoring tests

### T-027: Claude Contract Tests
**Status:** done
**Covers:** R-025
**Complexity:** low
**Depends On:** T-021
**Files:**
- `src/lib/adapters/__tests__/claude.test.ts` — generate + stream tests

### T-028: OpenAI Contract Tests
**Status:** done
**Covers:** R-026
**Complexity:** low
**Depends On:** T-021
**Files:**
- `src/lib/adapters/__tests__/openai.test.ts` — instant + pro tier tests

---

## Phase 10: Agent Node Unit Tests (R-027 ~ R-032)

### T-029: orchestratorNode Tests
**Status:** done
**Covers:** R-027
**Complexity:** low
**Depends On:** T-021
**Files:**
- `src/lib/agents/__tests__/orchestrator.node.test.ts` — transcript normalization + edge cases

### T-030: conversationAgentNode Tests
**Status:** done
**Covers:** R-028
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/agents/__tests__/conversation-agent.node.test.ts` — prompt building + CEFR + profile injection

### T-031: guardAgentNode Tests
**Status:** done
**Covers:** R-029
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/agents/__tests__/guard-agent.node.test.ts` — 5 safety checks + retry + fail-open

### T-032: pronunciationEvaluatorNode Tests
**Status:** done
**Covers:** R-030
**Complexity:** low
**Depends On:** T-021
**Files:**
- `src/lib/agents/__tests__/pronunciation-evaluator.node.test.ts` — scores pass-through + feedback gen

### T-033: grammarEvaluatorNode Tests
**Status:** done
**Covers:** R-031
**Complexity:** medium
**Depends On:** T-021
**Files:**
- `src/lib/agents/__tests__/grammar-evaluator.node.test.ts` — error detection + 5-cap + edge cases

### T-034: learnerProfilingNode Tests
**Status:** done
**Covers:** R-032
**Complexity:** medium
**Depends On:** T-021, T-022
**Files:**
- `src/lib/agents/__tests__/learner-profiling.node.test.ts` — fact extraction + DB write + 3-turn minimum

---

## Phase 11: Pipeline Integration Tests (R-033 ~ R-036)

### T-035: AudioProcessor Tests
**Status:** done
**Covers:** R-036
**Complexity:** low
**Depends On:** T-021
**Files:**
- `src/lib/pipeline/__tests__/audio-processor.test.ts` — float32ToInt16 + hasSpeech + resample

### T-036: ASRStream Integration Tests
**Status:** done
**Covers:** R-033
**Complexity:** high
**Depends On:** T-024
**Files:**
- `src/lib/pipeline/__tests__/asr-stream.test.ts` — audio capture → PCM → Deepgram → transcript

### T-037: TTSStream Integration Tests
**Status:** done
**Covers:** R-034
**Complexity:** medium
**Depends On:** T-023
**Files:**
- `src/lib/pipeline/__tests__/tts-stream.test.ts` — PCM→AudioBuffer + state machine + cancel

### T-038: E2EPipeline Integration Tests
**Status:** done
**Covers:** R-035
**Complexity:** high
**Depends On:** T-036, T-037
**Files:**
- `src/lib/pipeline/__tests__/e2e-pipeline.test.ts` — full pipeline + error recovery + sendText

---

## Phase 12: Page E2E Tests (R-037 ~ R-039)

### T-039: /chat Page E2E
**Status:** done
**Covers:** R-037
**Complexity:** medium
**Depends On:** T-022
**Files:**
- `e2e/chat.spec.ts` — page load + mic button + messages + scenario param

### T-040: /pronunciation Page E2E
**Status:** done
**Covers:** R-038
**Complexity:** medium
**Depends On:** T-022
**Files:**
- `e2e/pronunciation.spec.ts` — difficulty select + recording + score display

### T-041: /progress Page E2E
**Status:** done
**Covers:** R-039
**Complexity:** medium
**Depends On:** T-022
**Files:**
- `e2e/progress.spec.ts` — stat cards + charts + CTA navigation

---

## Task Dependency Graph (Phase 8-12)

```
Phase 8:  T-019 ─┬─ T-021 ── T-022
          T-020 ─┘

Phase 9:  T-023 ←── T-021  (Cartesia FIX)
          T-024 ←── T-021  (Deepgram)
          T-025 ←── T-021  (DeepSeek)
          T-026 ←── T-021  (Azure)
          T-027 ←── T-021  (Claude)
          T-028 ←── T-021  (OpenAI)

Phase 10: T-029 ←── T-021
          T-030 ←── T-021
          T-031 ←── T-021
          T-032 ←── T-021
          T-033 ←── T-021
          T-034 ←── T-021, T-022

Phase 11: T-035 ←── T-021
          T-036 ←── T-024
          T-037 ←── T-023
          T-038 ←── T-036, T-037

Phase 12: T-039 ←── T-022
          T-040 ←── T-022
          T-041 ←── T-022
```

## Summary

| Phase | Tasks | P0 | P1 |
|---|---|---|---|
| 8. Test Infrastructure | T-019 ~ T-022 | 4 | 0 |
| 9. API Contract Tests | T-023 ~ T-028 | 4 | 2 |
| 10. Agent Node Tests | T-029 ~ T-034 | 3 | 3 |
| 11. Pipeline Tests | T-035 ~ T-038 | 3 | 1 |
| 12. Page E2E | T-039 ~ T-041 | 1 | 2 |
| **Previous Total** | **41** | **31** | **10** |

---

## Phase 13: ASR Confidence Pipeline (R-040 ~ R-051)

> Generated: 2026-06-06
> Based on: devflow/design.md Section 8

### T-140: WordConfidence + EnrichedTranscript 类型定义 ✅
**Status:** done
**Covers:** R-040, R-041
**Complexity:** low
**Depends On:** none
**Files:**
- `adapters/types.ts` — Add `WordConfidence`, `EnrichedTranscript`, `ScrubConfig`, `DEFAULT_SCRUB_CONFIG`; extend `ASRTranscript` with optional `words?: WordConfidence[]`

### T-141: Deepgram 逐词置信度启用 ✅
**Status:** done
**Covers:** R-042
**Complexity:** medium
**Depends On:** T-140
**Files:**
- `adapters/asr/deepgram.adapter.ts` — Add `words=true` URL param; parse `alternative.words[]` into `WordConfidence[]`

### T-142: EnrichedTranscript 构建器 ✅
**Status:** done
**Covers:** R-043
**Complexity:** medium
**Depends On:** T-140
**Files:**
- `pipeline/enriched-transcript.ts` (NEW) — `buildEnrichedTranscript(ASRTranscript[], ScrubConfig?)` + `calculateWeightedConfidence()`

### T-143: ASRBridge 回调升级 ✅
**Status:** done
**Covers:** R-044
**Complexity:** medium
**Depends On:** T-140, T-142
**Files:**
- `pipeline/asr-bridge.ts` — Accumulate `ASRTranscript[]` chunks (not plain text); build `EnrichedTranscript` after 800ms silence; callback signature `(transcript: EnrichedTranscript) => void`

### T-144: SessionPipeline 适配 ✅
**Status:** done
**Covers:** R-045
**Complexity:** low
**Depends On:** T-143
**Files:**
- `pipeline/session-pipeline.ts` — Pass `EnrichedTranscript` to `graphRunner.run(enriched)`

### T-145: GraphRunner State 升级 ✅
**Status:** done
**Covers:** R-046
**Complexity:** medium
**Depends On:** T-140
**Files:**
- `agents/state.ts` — Add `enrichedTranscript: Annotation<EnrichedTranscript | null>` to `MainLineAnnotation`
- `agents/graph-runner.ts` — `run()` accepts `EnrichedTranscript | string`; calls `scrubTranscript()`; stores both `enrichedTranscript` and scrubbed `transcriptText` in state

### T-146: 硬过滤器 text-scrubber ✅
**Status:** done
**Covers:** R-047
**Complexity:** medium
**Depends On:** T-142, T-145
**Files:**
- `pipeline/text-scrubber.ts` (NEW) — `scrubTranscript(enriched, fallbackText?, config?)` replaces confidence < 0.3 words with `[uncertain:word]`; `buildConfidenceNotes(enriched)` generates prompt section

### T-147: 文本评估器 prompt 注入 ✅
**Status:** done
**Covers:** R-048
**Complexity:** medium
**Depends On:** T-145, T-146
**Files:**
- `agents/nodes/text-evaluator.node.ts` — Read `state.enrichedTranscript`; call `buildConfidenceNotes()` and append to user message

### T-148: 教学引擎置信度感知 ✅
**Status:** done
**Covers:** R-049
**Complexity:** medium
**Depends On:** T-145
**Files:**
- `agents/nodes/teaching-engine.node.ts` — Pass `asrConfidence` and `asrMediumConfWordCount` to `buildContextMessage()`; add `## ASR Quality` section; warn when confidence < 0.5

### T-149: 向后兼容手动文本输入 ✅
**Status:** done
**Covers:** R-050
**Complexity:** low
**Depends On:** T-145, T-146
**Files:**
- No code changes needed — `GraphRunner.run(string)` naturally handles backward compatibility: `enrichedTranscript = null`, `scrubTranscript(null, rawText)` returns raw text unchanged

### T-150: Trace 面板展示置信度 ✅
**Status:** done
**Covers:** R-051
**Complexity:** medium
**Depends On:** T-145
**Files:**
- `server.ts` — Include `enrichedTranscript` in `/test/text` JSON response
- `test.html` — Add ASR Confidence section to trace panel: overall confidence bar (green/amber/red), word-level highlighting, medium-confidence word notes; CSS styles for `.asr-*` classes

---

## Phase 13 Dependency Graph

```
T-140 (types) ─┬─→ T-141 (Deepgram)
               ├─→ T-142 (builder) ──→ T-143 (ASRBridge) ──→ T-144 (SessionPipeline)
               └─→ T-145 (GraphRunner) ─┬─→ T-146 (scrubber)
                                        ├─→ T-147 (text evaluator) ← T-146
                                        ├─→ T-148 (teaching engine)
                                        ├─→ T-149 (backward compat) ← T-146
                                        └─→ T-150 (trace panel)
```

---

## Summary (Phase 13)

| Phase | Tasks | P0 | P1 | P2 |
|---|---|---|---|---|
| 13. ASR Confidence | T-140 ~ T-150 | 8 | 3 | 0 |
| **Previous Total** | **41** | **31** | **10** | **0** |
| **Grand Total** | **52** | **39** | **13** | **0** |

---

## Phase 14: BDD — Benchmark-Driven Development (R-052 ~ R-069)

### T-151: Foundation — Types + Config ✅
**Status:** done
**Covers:** R-052, R-057
**Complexity:** low
**Depends On:** none
**Files:**
- `benchmarks/types.ts` — TraceRecord, TraceStep, NodeCase, TurnCase, SessionCase, JudgeResult, BenchmarkResult, RegressionReport
- `benchmarks/config.ts` — BenchmarkConfig with defaults
- `benchmarks/index.ts` — re-exports
- `.gitignore` — add benchmarks/traces/, reports/, cases/
- `package.json` — add bench:run, bench:report, bench:compare, bench:synthesize scripts

### T-152: Trace Writer + Reader ✅
**Status:** done
**Covers:** R-052, R-053
**Complexity:** low
**Depends On:** T-151
**Files:**
- `benchmarks/trace/trace-writer.ts` — JSONL append writer (createTraceWriter, appendStep, writeRecord, close)
- `benchmarks/trace/trace-reader.ts` — JSONL reader (readTraces, filterByNode, getLatestRun, listRuns)

### T-153: Trace Middleware ✅
**Status:** done
**Covers:** R-054
**Complexity:** medium
**Depends On:** T-151, T-152
**Files:**
- `benchmarks/trace/trace-middleware.ts` — withTrace() HOF, initTraceRun, finalizeTraceRun, getPendingSteps

### T-154: Graph.ts Integration ✅
**Status:** done
**Covers:** R-055
**Complexity:** low
**Depends On:** T-153
**Files:**
- `src/lib/agents/graph.ts` — wrap 7 nodes with withTrace()

### T-155: Synthesis Prompts + Engine ✅
**Status:** done
**Covers:** R-058, R-059
**Complexity:** high
**Depends On:** T-151
**Files:**
- `benchmarks/synthesize/prompts/node-level.ts` — buildNodeLevelPrompt()
- `benchmarks/synthesize/prompts/turn-level.ts` — buildTurnLevelPrompt()
- `benchmarks/synthesize/prompts/session-level.ts` — buildSessionLevelPrompt()
- `benchmarks/synthesize/prompts/robustness.ts` — buildRobustnessPrompt()
- `benchmarks/synthesize/synthesize-engine.ts` — synthesize(), writeGoldenCases()

### T-156: Rubrics + Judge + Runner ✅
**Status:** done
**Covers:** R-063, R-064, R-065
**Complexity:** high
**Depends On:** T-151, T-152
**Files:**
- `benchmarks/evaluator/rubrics.ts` — RUBRICS (4 dimensions, 1-5 scale), buildJudgePrompt()
- `benchmarks/evaluator/judge.ts` — judge(), judgeAll()
- `benchmarks/evaluator/runner.ts` — runBenchmark(), loadGoldenCases()

### T-157: Comparator + Reporter ✅
**Status:** done
**Covers:** R-066, R-067
**Complexity:** medium
**Depends On:** T-156
**Files:**
- `benchmarks/evaluator/comparator.ts` — compareRuns()
- `benchmarks/evaluator/reporter.ts` — generateReport(), generateJsonReport()

### T-158: CLI Tool ✅
**Status:** done
**Covers:** R-068
**Complexity:** medium
**Depends On:** T-156, T-157, T-155
**Files:**
- `benchmarks/cli.ts` — run, report, compare, synthesize commands

### T-159: Turn/Session Aggregation ✅
**Status:** done
**Covers:** R-056
**Complexity:** low
**Depends On:** T-153, T-154
**Files:**
- `benchmarks/trace/trace-aggregator.ts` — aggregateTurnRecord(), aggregateSessionRecord()

### T-160: Framework Unit Tests ✅
**Status:** done
**Covers:** R-069
**Complexity:** medium
**Depends On:** T-152, T-153, T-156
**Files:**
- `benchmarks/__tests__/trace-writer.test.ts`
- `benchmarks/__tests__/trace-reader.test.ts`
- `benchmarks/__tests__/judge.test.ts`
- `benchmarks/__tests__/comparator.test.ts`

### Dependency Graph (Phase 14)

```
T-151 (types + config)
  ├─→ T-152 (writer + reader) ─→ T-153 (middleware) ─→ T-154 (graph integration) ─→ T-159 (aggregation)
  │                         └─→ T-156 (rubrics + judge + runner) ─→ T-157 (comparator + reporter)
  │                                                              ─→ T-158 (CLI)
  └─→ T-155 (synthesis prompts + engine) ─→ T-158
```

---

## Summary (Phase 14)

| Phase | Tasks | P0 | P1 | P2 |
|---|---|---|---|---|
| 14. BDD Framework | T-151 ~ T-160 | 7 | 3 | 0 |
| **Previous Total** | **52** | **39** | **13** | **0** |
| **Grand Total** | **62** | **46** | **16** | **0** |

---

## Phase 15: ASR 中英混合识别优化 (R-070 ~ R-080)

### T-161: Deepgram `language=multi` + endpointing — MVP Server ✅
**Status:** done
**Covers:** R-070
**Dependencies:** none
**Complexity:** low
**Files:**
- `mvp/server/src/adapters/types.ts` — Add `endpointing?: number` to `ASRConfig`
- `mvp/server/src/adapters/asr/deepgram.adapter.ts` — Add `endpointing` param to WebSocket URL
- `mvp/server/src/pipeline/asr-bridge.ts` — Change `language: "en"` → `"multi"`, add `endpointing: 100`

**Description:** Enable Deepgram multilingual mode and recommended endpointing for code-switching.

---

### T-162: Deepgram `language=multi` + endpointing — Demo Frontend ✅
**Status:** done
**Covers:** R-071
**Dependencies:** none
**Complexity:** low
**Files:**
- `demo/src/lib/adapters/deepgram.adapter.ts` — Default language → `"multi"`, add `endpointing`
- `demo/src/lib/pipeline/asr-stream.ts` — Default language → `"multi"`

**Description:** Same Deepgram multi optimization for Demo frontend path.

---

### T-163: 百炼 Paraformer 环境变量与配置 ✅
**Status:** done
**Covers:** R-072
**Dependencies:** none
**Complexity:** low
**Files:**
- `mvp/server/.env.example` — Add `DASHSCOPE_API_KEY` and `ASR_PROVIDER`
- `mvp/server/src/adapters/asr/paraformer.config.ts` — New: Paraformer config constants

**Description:** Define environment variables and configuration constants for DashScope Paraformer API.

---

### T-164: ParaformerAdapter — MVP Server ✅
**Status:** done
**Covers:** R-073
**Dependencies:** T-163
**Complexity:** high
**Files:**
- `mvp/server/src/adapters/asr/paraformer.adapter.ts` — New: Full ASRProvider implementation

**Description:** Implement Paraformer real-time ASR adapter using DashScope WebSocket API. Protocol: run-task → task-started → audio(binary) → result-generated → finish-task → task-finished.

---

### T-165: ASRBridge 解耦 + Factory 切换 ✅
**Status:** done
**Covers:** R-074, R-075
**Dependencies:** T-164
**Complexity:** medium
**Files:**
- `mvp/server/src/pipeline/asr-bridge.ts` — Accept `ASRProvider` via constructor, remove DeepgramAdapter import
- `mvp/server/src/adapters/factory.ts` — `getASR()` reads `ASR_PROVIDER` env var
- `mvp/server/src/pipeline/session-pipeline.ts` — Pass Factory ASR to ASRBridge

**Description:** Decouple ASRBridge from DeepgramAdapter, enable provider switching via environment variable.

---

### T-166: Demo ParaformerAdapter + Provider 切换 ✅
**Status:** done
**Covers:** R-076, R-077
**Dependencies:** T-163
**Complexity:** medium
**Files:**
- `demo/src/lib/adapters/paraformer.adapter.ts` — New: Demo Paraformer adapter
- `demo/src/lib/pipeline/asr-stream.ts` — Add `provider` option to `ASROptions`

**Description:** Demo frontend Paraformer adapter and provider switching in ASRStream.

---

### T-167: ParaformerAdapter 单元测试 ✅
**Status:** done
**Covers:** R-080
**Dependencies:** T-164
**Complexity:** medium
**Files:**
- `mvp/server/src/__tests__/adapters/paraformer.adapter.test.ts` — New: Unit tests

**Description:** Mock WebSocket tests for ParaformerAdapter lifecycle, result parsing, and error handling.

---

### T-168: 中英混合识别验证 + 兼容性检查 ✅
**Status:** done
**Covers:** R-078, R-079
**Dependencies:** T-161, T-162, T-165
**Complexity:** medium
**Files:**
- `mvp/server/src/agents/proactive/code-switch.ts` — Verify CJK regex compatibility
- `mvp/server/src/pipeline/text-scrubber.ts` — Verify confidence handling compatibility

**Description:** Verify code-switch detection and text scrubber work correctly with multi-mode ASR output.

---

### Dependency Graph (Phase 15)

```
T-161 (Deepgram multi — MVP)  ─┐
                                 ├─→ T-168 (验证)
T-162 (Deepgram multi — Demo) ─┤
T-165 (Bridge解耦+Factory)  ───┘

T-163 (百炼配置) ──→ T-164 (ParaformerAdapter) ──→ T-165
                    T-164 ──→ T-167 (单元测试)
T-163 ──→ T-166 (Demo Paraformer)
```

### Summary (Phase 15)

| Phase | Tasks | P0 | P1 | P2 |
|---|---|---|---|---|
| 15. ASR Code-Switch ✅ | T-161 ~ T-168 | 5 | 3 | 0 |
| **Previous Total** | **62** | **46** | **16** | **0** |
| **Grand Total** | **70** | **51** | **19** | **0** |

---

## Phase 16: TTS 打断 + 话题推荐 + Demo 清理

### T-169: TTSBridge 句子级播放追踪 + PlaybackResult ✅

**Status:** done
**Covers:** R-093
**Dependencies:** none
**Files:**
- `mvp/server/src/pipeline/tts-bridge.ts` — PlaybackResult 接口 + speak() 返回 sentence 级追踪
- `mvp/server/src/pipeline/session-pipeline.ts` — PlaybackResult import + speak() 签名更新

---

### T-170: 服务端语音打断检测 (VAD in session-pipeline) ✅

**Status:** done
**Covers:** R-094
**Dependencies:** T-169
**Files:**
- `mvp/server/src/pipeline/vad.ts` — 新建 RMS 计算 + 语音状态机检测
- `mvp/server/src/pipeline/session-pipeline.ts` — onAudio() 中 VAD 检测 + 自动触发 barge-in
- `mvp/server/src/pipeline/index.ts` — VAD 类型 re-export

---

### T-171: DeliveryStatus 追踪模型 ✅

**Status:** done
**Covers:** R-095
**Dependencies:** T-169
**Files:**
- `mvp/server/src/pipeline/delivery-tracker.ts` — 新建 DeliveryStatus + buildDeliveryStatus()

---

### T-172: ConversationTurn 增加 deliveryStatus ✅

**Status:** done
**Covers:** R-096
**Dependencies:** T-171
**Files:**
- `mvp/server/src/agents/state.ts` — ConversationTurn 增加 deliveryStatus 字段
- `mvp/server/src/pipeline/delivery-tracker.ts` — DeliveryStatus 类型 export

---

### T-173: LLM Prompt 注入未传达警告 ✅

**Status:** done
**Covers:** R-097
**Dependencies:** T-172
**Files:**
- `mvp/server/src/agents/nodes/conversation-tutor.node.ts` — Unheard Content Warning 注入逻辑

---

### T-174: WebSocket tts_interrupted 通知消息 ✅

**Status:** done
**Covers:** R-098
**Dependencies:** T-169, T-171
**Files:**
- `mvp/server/src/ws/protocol.ts` — TTSInterruptedMessage schema + createTTSInterruptedMessage()

---

### T-175: barge_in reason 链路完善 ✅

**Status:** done
**Covers:** R-099
**Dependencies:** T-171
**Files:**
- `mvp/server/src/ws/ws-manager.ts` — reason 传入 onBargeIn(reason)
- `mvp/server/src/pipeline/session-pipeline.ts` — onBargeIn(reason) 签名更新

---

### T-176: topics 表设计 + Migration ✅

**Status:** done
**Covers:** R-100
**Dependencies:** none
**Files:**
- `mvp/server/src/db/schema.ts` — topics 表 + topicsRelations + scenariosRelations 扩展

---

### T-177: 话题数据填充 seed 脚本 ✅

**Status:** done
**Covers:** R-101
**Dependencies:** T-176
**Files:**
- `mvp/server/src/db/seed-topics.ts` — 6 场景 × 108 话题 seed 数据

---

### T-178: learnerProfiles topicProfile 字段 ✅

**Status:** done
**Covers:** R-102
**Dependencies:** T-176
**Files:**
- `mvp/server/src/db/schema.ts` — learnerProfiles 增加 topicProfile JSONB 字段

---

### T-179: topic_history 表 + Migration ✅

**Status:** done
**Covers:** R-103
**Dependencies:** T-176
**Files:**
- `mvp/server/src/db/schema.ts` — topicHistory 表 + topicHistoryRelations + 反向 relations

---

### T-180: topic-recommender 推荐引擎 ✅

**Status:** done
**Covers:** R-104
**Dependencies:** T-177, T-178
**Files:**
- `mvp/server/src/agenda/topic-recommender.ts` — 加权评分推荐算法

---

### T-181: SessionPipeline 话题推荐集成 ✅

**Status:** done
**Covers:** R-105
**Dependencies:** T-180
**Files:**
- `mvp/server/src/pipeline/session-pipeline.ts` — initTopic() + getScenarioId() + topicInitPromise
- `mvp/server/src/agents/state.ts` — SessionMeta 增加 topicInfo 字段
- `mvp/server/src/agents/graph-runner.ts` — 暴露 sessionMeta getter

---

### T-182: 动态开场白生成 ✅

**Status:** done
**Covers:** R-106
**Dependencies:** T-181
**Files:**
- `mvp/server/src/agents/nodes/prompt-assembly.node.ts` — buildTopicPrompt() + roundIndex===0 注入

---

### T-183: 会话结束知识画像更新 ✅

**Status:** done
**Covers:** R-107
**Dependencies:** T-178, T-179
**Files:**
- `mvp/server/src/session/profile-updater.ts` — updateTopicProfile() 函数

---

### T-184: 删除 Demo 目录 ✅

**Status:** done
**Covers:** R-108
**Dependencies:** none
**Files:**
- `demo/` — 目录已删除
- `package.json` — workspaces 已清理
- `package-lock.json` — npm install 自动更新

---

### Dependency Graph (Phase 16)

```
Feature 1: TTS 打断 + 未传达追踪
────────────────────────────────────────
T-169 (PlaybackResult) ─┬─→ T-170 (VAD 打断)
                        ├─→ T-171 (DeliveryStatus) ─→ T-172 (ConversationTurn)
                        │                                  └─→ T-173 (LLM Prompt)
                        └─→ T-174 (tts_interrupted) [P1]

T-171 ─→ T-175 (barge_in reason) [P1]

Feature 2: 话题推荐 + 知识画像
────────────────────────────────────────
T-176 (topics 表) ─┬─→ T-177 (seed 数据) ─→ T-180 (推荐引擎) ─→ T-181 (会话集成)
                   │                                                   └─→ T-182 (动态开场白)
                   ├─→ T-178 (topicProfile 字段) ─→ T-183 (画像更新) [P1]
                   └─→ T-179 (topic_history 表)

T-180 也依赖 T-178

Feature 3: Demo 清理
────────────────────────────────────────
T-184 — 独立并行

Parallel execution:
  Group A: T-169 + T-176 + T-184  (no deps)
  Group B: T-170, T-171, T-174 + T-177, T-178, T-179  (after Group A)
  Group C: T-172, T-175 + T-180  (after Group B)
  Group D: T-173 + T-181  (after Group C)
  Group E: T-182 + T-183  (after Group D)
```

### Summary (Phase 16)

| Priority | Count | Items |
|---|---|---|
| P0 | 13 | T-169 ~ T-173, T-176 ~ T-182, T-184 |
| P1 | 3 | T-174, T-175, T-183 |
| **Total** | **16** | T-169 ~ T-184 |

---

## Phase 13: Web Frontend MVP — Expo/React Native Web

### T-185: Expo 项目初始化

**Status:** in_progress
**Covers:** R-081
**Complexity:** medium
**Depends On:** none
**Files:**
- `mvp/client/app.json`
- `mvp/client/package.json`
- `mvp/client/tsconfig.json`
- `mvp/client/app/_layout.tsx`
- `mvp/client/app/(tabs)/_layout.tsx`

**Description:** 在 mvp/client/ 创建 Expo 项目（SDK 52），配置 Expo Router 文件式路由、React Native Web、TypeScript，搭建 Tab 导航骨架

**Acceptance Criteria:**
- [ ] `npx expo start --web` 可启动 Web 端
- [ ] Expo Router 文件式路由配置完成
- [ ] Tab 导航结构可见（首页/进度/设置）
- [ ] TypeScript strict mode，零编译错误
- [ ] 项目独立于 mvp/server/

---

### T-186: 设计 Token 系统

**Status:** done
**Covers:** R-092
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/client/src/design/tokens.ts`

**Description:** 定义统一设计 Token：颜色体系（品牌色/语义色/中性色）、字体层级（heading/body/caption）、间距系统（4px base）、圆角、阴影

**Acceptance Criteria:**
- [ ] colors 对象含 primary, accent, success, error, background, surface, text 等
- [ ] typography 对象定义 fontSize + lineHeight 层级
- [ ] spacing 基于 4px 步进（4, 8, 12, 16, 20, 24, 32, 48）
- [ ] lightTheme 和 darkTheme 两套完整 Token

---

### T-187: HTTP API 服务层

**Status:** done
**Covers:** R-088
**Complexity:** medium
**Depends On:** T-185
**Files:**
- `mvp/client/src/services/http.service.ts`
- `mvp/client/src/types/api.ts`

**Description:** 封装 fetch 为 HttpService 类，提供 GET/POST 方法，统一错误处理、baseURL 配置、响应类型定义

**Acceptance Criteria:**
- [ ] HttpService.get<T>(path) 返回泛型 T
- [ ] HttpService.post<T>(path, body) 返回泛型 T
- [ ] 网络错误时抛出统一 HttpError
- [ ] API 响应类型定义（Scenario, SessionConfig, TextResponse 等）
- [ ] baseURL 从环境变量读取，默认 localhost:8787

---

### T-188: WebSocket 服务层

**Status:** done
**Covers:** R-088
**Complexity:** medium
**Depends On:** T-185
**Files:**
- `mvp/client/src/services/websocket.service.ts`
- `mvp/client/src/types/ws.ts`

**Description:** 封装原生 WebSocket 为 WebSocketService 类，支持连接管理、消息分发（type-based routing）、心跳、自动重连

**Acceptance Criteria:**
- [ ] connect(sessionId) 建立 WebSocket 连接
- [ ] onMessage(type, handler) 按消息类型注册回调
- [ ] send(message) 发送 JSON 消息
- [ ] 30s 自动 ping 心跳
- [ ] 断开时指数退避重连（1s/2s/4s/8s，最多 5 次）

---

### T-189: Theme + Auth Context

**Status:** done
**Covers:** R-081, R-082
**Complexity:** low
**Depends On:** T-185
**Files:**
- `mvp/client/src/contexts/ThemeContext.tsx`
- `mvp/client/src/contexts/AuthContext.tsx`
- `mvp/client/src/hooks/useAuth.ts`

**Description:** 创建主题上下文（浅色/深色切换）和用户认证上下文（昵称存储/读取/登出）

**Acceptance Criteria:**
- [ ] ThemeProvider 包裹根布局，提供 theme + toggleTheme
- [ ] AuthProvider 包裹根布局，提供 nickname + login + logout
- [ ] 昵称存储在 AsyncStorage，启动时自动读取
- [ ] useAuth hook 返回 { nickname, login, logout, isLoggedIn }

---

### T-190: 音频采集服务

**Status:** done
**Covers:** R-085
**Complexity:** medium
**Depends On:** T-187, T-188
**Files:**
- `mvp/client/src/services/audio/capture.ts`
- `mvp/client/src/hooks/useAudioCapture.ts`

**Description:** 浏览器麦克风采集 → 48kHz→16kHz 重采样 → Float32→Int16 PCM → base64 编码 → 通过回调输出

**Acceptance Criteria:**
- [ ] getUserMedia 获取麦克风权限
- [ ] AudioContext + ScriptProcessor 采集音频
- [ ] 48kHz→16kHz 降采样（线性插值）
- [ ] Float32→Int16 编码
- [ ] start/stop 控制采集启停
- [ ] 回调输出 base64 PCM chunk

---

### T-191: TTS 播放服务

**Status:** done
**Covers:** R-086
**Complexity:** medium
**Depends On:** T-187, T-188
**Files:**
- `mvp/client/src/services/audio/playback.ts`
- `mvp/client/src/hooks/useTTSPlayback.ts`

**Description:** 接收 base64 PCM chunk，解码 → AudioBuffer → AudioContext 调度播放队列，支持 chunk 排队和中断

**Acceptance Criteria:**
- [ ] enqueue(base64Chunk) 解码并排入播放队列
- [ ] AudioContext scheduleSource 无间隙播放
- [ ] isLast 标记时切换回 idle 状态
- [ ] interrupt() 清除队列并停止播放

---

### T-192: 语音对话状态机

**Status:** done
**Covers:** R-084, R-087
**Complexity:** high
**Depends On:** T-188, T-190, T-191
**Files:**
- `mvp/client/src/hooks/useVoiceChat.ts`

**Description:** 核心语音对话状态机 hook，管理 idle→connecting→ready→listening→processing→playing→error 状态转换

**Acceptance Criteria:**
- [ ] 7 状态完整实现（idle/connecting/ready/listening/processing/playing/error）
- [ ] WebSocket 消息触发状态转换（connected→ready, transcript→processing, tts_stream→playing）
- [ ] barge_in 打断逻辑
- [ ] 对话历史数组管理（ChatMessage[]）
- [ ] session_event 处理（phase_change, wrapup, session_end）

---

### T-193: 登录页

**Status:** done
**Covers:** R-082
**Complexity:** low
**Depends On:** T-189
**Files:**
- `mvp/client/app/login.tsx`

**Description:** 昵称输入页，简洁设计：Logo + 输入框 + 进入按钮，首次打开/退出后跳转到此页

**Acceptance Criteria:**
- [ ] 输入框 + 进入按钮
- [ ] 空昵称时按钮 disabled
- [ ] 输入后存储到 AuthContext，跳转首页
- [ ] 已登录用户直接跳转首页

---

### T-194: 首页 — 场景选择

**Status:** done
**Covers:** R-083
**Complexity:** medium
**Depends On:** T-187, T-189
**Files:**
- `mvp/client/app/(tabs)/index.tsx`
- `mvp/client/src/hooks/useScenarios.ts`
- `mvp/client/src/components/ScenarioCard.tsx`

**Description:** 场景卡片网格，6 个场景（日常/旅行/商务/面试/IELTS/TOEFL），CEFR 选择器，用户信息头部

**Acceptance Criteria:**
- [ ] GET /scenarios 加载场景列表
- [ ] 场景卡片显示名称、描述、CEFR、阶段图标
- [ ] CEFR 级别选择器默认值从 AuthContext 读取
- [ ] 点击卡片 POST /test/session，成功后跳转 chat

---

### T-195: 语音对话页

**Status:** done
**Covers:** R-084, R-085, R-086, R-087
**Complexity:** high
**Depends On:** T-192
**Files:**
- `mvp/client/app/chat.tsx`
- `mvp/client/src/components/ChatBubble.tsx`
- `mvp/client/src/components/ChatList.tsx`
- `mvp/client/src/components/MicButton.tsx`
- `mvp/client/src/components/InterruptButton.tsx`
- `mvp/client/src/components/TranscriptDisplay.tsx`
- `mvp/client/src/components/ConnectionStatus.tsx`

**Description:** 核心语音对话页：聊天气泡列表 + 麦克风按钮 + 打断按钮 + 连接状态指示器 + 实时字幕

**Acceptance Criteria:**
- [ ] ChatList 渲染对话历史（用户右对齐/蓝色，AI 左对齐/灰色）
- [ ] MicButton 4 种状态切换（idle/listening/processing/playing）+ 对应动画
- [ ] InterruptButton AI 播放中可点击，发送 barge_in
- [ ] TranscriptDisplay 显示 interim 字幕实时更新
- [ ] ConnectionStatus 显示连接/断开/重连状态
- [ ] 接收 session_event 后显示 phase_change 通知

---

### T-196: 会话报告页

**Status:** done
**Covers:** R-089
**Complexity:** medium
**Depends On:** T-189
**Files:**
- `mvp/client/app/report.tsx`
- `mvp/client/src/components/correction/CorrectionList.tsx`
- `mvp/client/src/components/correction/ErrorDistribution.tsx`

**Description:** 会话结束后的纠错汇总、语法错误分布图表、改进建议列表

**Acceptance Criteria:**
- [ ] CorrectionList 展示 original → correction + 中文解释
- [ ] ErrorDistribution 饼图/柱状图显示错误类型分布
- [ ] "再来一轮"和"返回首页"按钮

---

### T-197: 学习进度页

**Status:** done
**Covers:** R-090
**Complexity:** medium
**Depends On:** T-189
**Files:**
- `mvp/client/app/(tabs)/progress.tsx`
- `mvp/client/src/components/StatsCard.tsx`
- `mvp/client/src/components/CEFRProgressBar.tsx`

**Description:** 学习统计仪表盘：4 张统计卡片、CEFR 进度条、趋势图

**Acceptance Criteria:**
- [ ] 4 张 StatsCard（对话次数/总时长/平均分/活跃天）
- [ ] CEFRProgressBar 显示当前级别和进度
- [ ] 空数据时显示引导 CTA

---

### T-198: 设置页

**Status:** done
**Covers:** R-091
**Complexity:** low
**Depends On:** T-189
**Files:**
- `mvp/client/app/(tabs)/settings.tsx`

**Description:** 用户信息编辑、CEFR 级别修改、退出登录

**Acceptance Criteria:**
- [ ] 编辑昵称（实时保存到 AsyncStorage）
- [ ] CEFR 级别选择器
- [ ] 关于信息（版本号）
- [ ] 退出登录按钮（清除数据 → 登录页）

---

### T-199: 响应式布局联调

**Status:** done
**Covers:** R-092
**Complexity:** medium
**Depends On:** T-193, T-194, T-195, T-196, T-197, T-198
**Files:**
- `mvp/client/app/_layout.tsx` (更新)
- 各页面组件适配

**Description:** 全页面响应式适配：桌面端居中内容区、平板端自适应、移动端全屏 + 底部 Tab

**Acceptance Criteria:**
- [ ] 桌面端（≥1024px）内容区 max-width 1200px 居中
- [ ] 场景卡片桌面 3 列，平板 2 列，移动 1 列
- [ ] 触摸目标 ≥ 44×44pt
- [ ] 对话页移动端全屏，无 Tab 栏

## Phase: Trace 页面 Session 聚合 (R-109 ~ R-113)

### T-200: API — GET /trace/sessions 接口

**Status:** done
**Covers:** R-109
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/src/server.ts` — 新增 `/trace/sessions` 路由，JOIN 查询 trace_runs + sessions + scenarios

**Verify:** `curl http://localhost:8787/trace/sessions` 返回聚合 JSON

### T-201: 前端 — trace.html Session 聚合重构

**Status:** done
**Covers:** R-110, R-111, R-112, R-113
**Complexity:** medium
**Depends On:** T-200
**Files:**
- `mvp/server/trace.html` — 侧边栏改为二级 Session/Round 结构，URL 参数支持，详情区适配

**Verify:** 浏览器打开 `/trace`，侧边栏按 Session 展示，展开/折叠正常，详情区正常渲染

---

## Summary

| Phase | Count | Items |
|---|---|---|
| Trace Session 聚合 | 2 | T-200 ~ T-201 |

---

## Phase: Benchmark 升级 + SOE 发音评估器 (R-118 ~ R-126)

### T-202: 修复 trace-writer 硬编码 "skip" 状态

**Status:** done
**Covers:** R-118
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/src/agents/trace-writer.ts` (line 69)

**Description:**
Change hardcoded `status: t.node === "pronunciation-evaluator" ? "skip" : "ok"` to determine status based on actual `pronunciationEvaluation` output content.

**Verify:** TC-320, TC-321, TC-322

---

### T-203: 验证 SOE 发音评估器端到端

**Status:** done
**Covers:** R-119
**Complexity:** low
**Depends On:** T-202
**Files:**
- `mvp/server/.env` (verify config)
- (no code changes — verification only)

**Description:**
Verify PRONUNCIATION_PROVIDER and TENCENT_* env vars configured, end-to-end test via /test/text with audioBase64, confirm trace shows real pronunciation scores.

**Verify:** TC-323, TC-324

---

### T-204: 更新 text_evaluator benchmark cases

**Status:** done
**Covers:** R-120
**Complexity:** medium
**Depends On:** none
**Files:**
- `demo/benchmarks/cases/node/text_evaluator.jsonl` (update all 53 cases + add C1/C2)

**Description:**
Update input_snapshot fields for all cases with abilityScore, kgWeaknesses, enrichedTranscript, fluencyMetrics. Add C1/C2 cases. Update toMainLineState() in cli.ts if needed to handle new fields.

**Verify:** TC-325, TC-326

---

### T-205: 创建 MockPronunciationAdapter + 注入

**Status:** done
**Covers:** R-121
**Complexity:** low
**Depends On:** none
**Files:**
- `demo/benchmarks/helpers/mock-pronunciation.ts` (new)
- `demo/benchmarks/cli.ts` (add mock injection logic)

**Description:**
Create MockPronunciationAdapter with 3 preset modes (high/medium/low). Wire into benchmark CLI cmdRun() via BENCH_MOCK_PRONUNCIATION env var.

**Verify:** TC-327, TC-328

---

### T-206: 创建 pronunciation_evaluator golden cases

**Status:** done
**Covers:** R-122
**Complexity:** medium
**Depends On:** T-205
**Files:**
- `demo/benchmarks/cases/node/pronunciation_evaluator.jsonl` (new)

**Description:**
Create 15-18 node-level golden cases for pronunciation evaluator. Cover high/medium/low scores, null audioBuffer, phoneme errors, empty transcript.

**Verify:** TC-329, TC-330, TC-331

---

### T-207: 创建 scene_evaluator golden cases

**Status:** done
**Covers:** R-123
**Complexity:** medium
**Depends On:** none
**Files:**
- `demo/benchmarks/cases/node/scene_evaluator.jsonl` (new)

**Description:**
Create 10-13 node-level golden cases for scene evaluator. Cover 5 scenarios, phase awareness, role consistency, edge cases.

**Verify:** TC-332, TC-333

---

### T-208: 导出历史对话 + 转 TurnCase + LLM 生成 criteria

**Status:** done
**Covers:** R-124, R-125
**Complexity:** medium
**Depends On:** none
**Files:**
- `mvp/server/scripts/export-conversations.ts` (new — SQL export)
- `demo/benchmarks/cases/turn/real-conversations.jsonl` (new)

**Description:**
Write script to export 20 conversations from trace_runs (joined with sessions/scenarios). Convert to TurnCase format. Use LLM to generate evaluation criteria for each case.

**Verify:** TC-334, TC-335, TC-336

---

### T-209: 重跑 benchmark + 验证通过率

**Status:** done
**Covers:** R-126
**Complexity:** low
**Depends On:** T-204, T-205, T-206, T-207, T-208
**Files:**
- (execution only, no code changes)

**Description:**
Set BENCH_MOCK_PRONUNCIATION=true, run full benchmark across all 3 node types + turn level, verify pass_rate >= 80%, generate HTML report.

**Verify:** TC-337, TC-338, TC-339

---

### Dependency Graph

```
T-202 (fix trace skip) ──→ T-203 (verify SOE)
T-204 (update text_evaluator cases) ────────────────────┐
T-205 (mock adapter) ──→ T-206 (pron cases) ───────────┤
T-207 (scene cases) ────────────────────────────────────┼─→ T-209 (re-run benchmark)
T-208 (export + convert history) ───────────────────────┘
```

### Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 3 | T-202 ~ T-204 |
| P1 | 4 | T-205 ~ T-206, T-208 |
| P2 | 1 | T-207 |
| P0 (exec) | 1 | T-209 |
| **Total** | **9** | T-202 ~ T-209 |

---



# ASR 中途停顿智能合并 (R-127 ~ R-130)

> Generated: 2026-06-07

## T-210: ASRBridge 状态机改造

**Status:** done
**Covers:** R-127, R-128
**Complexity:** medium
**Depends On:** none
**Files:** `mvp/server/src/pipeline/asr-bridge.ts`

**Changes:**
1. `FINALIZED_PAUSE_MS` 800 → 2000，更新 JSDoc 注释
2. 新增 `private _pending = false` + `get isPending(): boolean`
3. `resetFinalizedTimer` 回调中：提交前设 `_pending = true`，提交后**不清理** `finalizedChunks` 和 `audioChunks`
4. `sendAudio` 开头检测 `_pending` → 设回 `false`（取消旧提交，重回 COLLECTING）
5. 新增 `notifyComplete()` → 设 `_pending = false`，清理 chunks 和 audioChunks
6. `stop()` 方法调用 `notifyComplete()` 清理

**Acceptance:**
- [ ] TC-340 ~ TC-346 通过

---

## T-211: SessionPipeline 可撤回提交 + 重提交

**Status:** done
**Covers:** R-129
**Complexity:** medium
**Depends On:** T-210
**Files:** `mvp/server/src/pipeline/session-pipeline.ts`

**Changes:**
1. 新增 `private currentRunId = 0` 计数器
2. `onFinalizedText` 回调中：`const myRunId = ++this.currentRunId`，在 `await graphRunner.run()` 后检查 `myRunId !== this.currentRunId` → 过期则 return（不触发 TTS/错误记录）
3. 正常路径末尾调用 `this.asrBridge.notifyComplete()`
4. `onAudio` 中检测 `this.asrBridge.isPending` → 日志记录合并事件
5. 确保 `/test/text` 路径不受影响（不经过 ASRBridge）

**Acceptance:**
- [ ] TC-347 ~ TC-349 通过

---

## T-212: 边界处理 + 手动验证

**Status:** done
**Covers:** R-130
**Complexity:** low
**Depends On:** T-211
**Files:** `mvp/server/src/pipeline/asr-bridge.ts`, `mvp/server/src/pipeline/session-pipeline.ts`

**Changes:**
1. 确认 `stop()` 正确清理 pending 状态
2. 确认空文本 transcript 不影响合并逻辑
3. 手动验证停顿合并场景

**Acceptance:**
- [ ] TC-350 ~ TC-354 通过

---

## Dependency Graph

```
T-210 (ASRBridge 状态机) → T-211 (SessionPipeline 可撤回) → T-212 (边界 + 验证)
```

---

# MVP 产品化: Server 多用户 + Web 客户端 (R-131 ~ R-142)

> Generated: 2026-06-07

## T-213: SessionPool 实现

**Status:** done
**Covers:** R-131
**Complexity:** medium
**Depends On:** none
**Files:**
- `mvp/server/src/session/session-pool.ts` (new)
- `mvp/server/src/session/index.ts` (update)

**Description:**
创建 SessionPool 单例类，管理 `Map<number, SessionHandle>`。替代 server.ts 中全局 testRunner。

**Acceptance:**
- [ ] SessionPool 类: create / get / delete / has / attachPipeline / detachPipeline
- [ ] SessionHandle 接口: sessionId, graphRunner, pipeline, meta
- [ ] TC-355, TC-356, TC-357

---

## T-214: WebSocket 集成 SessionPool

**Status:** done
**Covers:** R-132
**Complexity:** medium
**Depends On:** T-213
**Files:**
- `mvp/server/src/ws/ws-manager.ts`
- `mvp/server/src/pipeline/session-pipeline.ts`

**Description:**
ws-manager 在 WebSocket 连接时从 SessionPool 获取/创建 SessionHandle，绑定 pipeline。

**Acceptance:**
- [ ] handleConnection 从 SessionPool get 或 create SessionHandle
- [ ] SessionPipeline 创建后 attachPipeline
- [ ] ws close 时 detachPipeline（保留 Handle）
- [ ] TC-358, TC-359, TC-360

---

## T-215: 匿名用户 API

**Status:** done
**Covers:** R-134
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/src/db/schema.ts`
- `mvp/server/src/server.ts`

**Description:**
users 表新增 anonymous_id 字段，POST /users/anonymous 创建匿名用户。

**Acceptance:**
- [ ] users schema 新增 anonymous_id VARCHAR(24) UNIQUE
- [ ] POST /users/anonymous → { userId, nickname }
- [ ] userId = anon_<nanoid(12)>
- [ ] TC-363, TC-364

---

## T-216: 会话 API 重构

**Status:** done
**Covers:** R-131, R-132
**Complexity:** medium
**Depends On:** T-213
**Files:**
- `mvp/server/src/server.ts`

**Description:**
新增 POST /sessions + POST /sessions/:id/text，通过 SessionPool 管理，旧端点保留兼容。

**Acceptance:**
- [ ] POST /sessions → SessionPool.create()
- [ ] POST /sessions/:id/text → SessionPool.get().graphRunner.run()
- [ ] /test/* 保留向后兼容

---

## T-217: Session 持久化

**Status:** done
**Covers:** R-133
**Complexity:** medium
**Depends On:** T-213, T-215
**Files:**
- `mvp/server/src/db/schema.ts`
- `mvp/server/src/server.ts`
- `mvp/server/src/pipeline/session-pipeline.ts`

**Description:**
sessions 表写入元信息，新增 conversation_turns 表，fire-and-forget 持久化。

**Acceptance:**
- [ ] POST /sessions 写入 sessions 表
- [ ] conversation_turns Drizzle schema + migration
- [ ] 每轮对话结束写入 conversation_turns
- [ ] TC-361, TC-362

---

## T-218: Web 客户端脚手架

**Status:** done
**Covers:** R-135
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/web/` (new directory)

**Description:**
创建 React + TypeScript + Vite 项目，dev proxy 配置，路由骨架。

**Acceptance:**
- [ ] package.json + vite.config.ts + tsconfig.json + index.html
- [ ] Vite proxy: /api → localhost:8787, /ws → ws://localhost:8787/ws
- [ ] Router: /, /login, /chat/:sessionId, /report/:sessionId
- [ ] styles/tokens.ts 复用 demo/ 设计 token
- [ ] TC-365

---

## T-219: 场景选择页

**Status:** done
**Covers:** R-136
**Complexity:** medium
**Depends On:** T-215, T-218
**Files:**
- `mvp/web/src/pages/LoginPage.tsx`
- `mvp/web/src/pages/ScenariosPage.tsx`
- `mvp/web/src/hooks/useAuth.ts`
- `mvp/web/src/hooks/useScenarios.ts`
- `mvp/web/src/services/api.ts`
- `mvp/web/src/components/ScenarioCard.tsx`
- `mvp/web/src/components/CEFRFilter.tsx`

**Description:**
匿名登录页 + 场景选择页。

**Acceptance:**
- [ ] LoginPage: 昵称 → POST /users/anonymous → localStorage
- [ ] ScenariosPage: GET /scenarios → 卡片 + CEFR 筛选
- [ ] 点击卡片 → POST /sessions → /chat/:sessionId
- [ ] TC-366, TC-367

---

## T-220: 语音对话页

**Status:** done
**Covers:** R-137
**Complexity:** high
**Depends On:** T-214, T-218, T-219
**Files:**
- `mvp/web/src/pages/ChatPage.tsx`
- `mvp/web/src/hooks/useVoiceChat.ts`
- `mvp/web/src/services/websocket.ts`
- `mvp/web/src/components/ChatBubble.tsx`
- `mvp/web/src/components/ChatList.tsx`
- `mvp/web/src/components/MicButton.tsx`
- `mvp/web/src/components/ConnectionStatus.tsx`

**Description:**
语音对话核心页面: WS 音频流 + 聊天气泡 + 麦克风状态机 + 打断。

**Acceptance:**
- [ ] WS 连接管理 + 状态指示器
- [ ] 麦克风采集 → 16kHz PCM → WS audio_chunk
- [ ] tts_stream 接收 → AudioContext 播放
- [ ] ChatBubble/ChatList 渲染
- [ ] MicButton 4 态切换
- [ ] 打断 + 文本 fallback + 权限降级
- [ ] TC-368, TC-369, TC-370

---

## T-221: 会话报告页

**Status:** done
**Covers:** R-138
**Complexity:** low
**Depends On:** T-220
**Files:**
- `mvp/web/src/pages/ReportPage.tsx`

**Description:**
会话结束后展示纠正汇总和发音评分。

**Acceptance:**
- [ ] 纠错列表 + 发音评分 + 改进建议
- [ ] "再来一轮" / "返回首页" 按钮
- [ ] TC-371

---

## T-222: 测试工具入口分离

**Status:** done
**Covers:** R-139
**Complexity:** low
**Depends On:** T-218
**Files:**
- `mvp/web/src/App.tsx`

**Description:**
确保生产 UI 不含 /test 和 /trace 链接。

**Acceptance:**
- [ ] TC-372

---

## T-223: ASR Chain-Window 合并

**Status:** done
**Covers:** R-140
**Complexity:** medium
**Depends On:** T-214
**Files:**
- `mvp/server/src/pipeline/asr-bridge.ts`
- `mvp/server/src/pipeline/session-pipeline.ts`

**Description:**
R-127~R-130 的 chain-window 方案。注意: T-210~T-212 已完成部分逻辑 (currentRunId 已存在于 session-pipeline.ts)。

**Acceptance:**
- [ ] FINALIZED_PAUSE_MS 确认已改为 2000
- [ ] 确认 chunks 保留+合并逻辑正确
- [ ] 确认 pending 清理正确
- [ ] TC-373, TC-374

---

## T-224: AI 响应感知优化

**Status:** done
**Covers:** R-141
**Complexity:** low
**Depends On:** T-220
**Files:**
- `mvp/web/src/pages/ChatPage.tsx`
- `mvp/web/src/components/MicButton.tsx`

**Description:**
loading 状态文案和 typing indicator。

**Acceptance:**
- [ ] "AI is thinking..." / "AI is speaking..." 状态文案
- [ ] 超过 3s 第二行文案
- [ ] TC-375

---

## T-225: 错误降级体验

**Status:** done
**Covers:** R-142
**Complexity:** low
**Depends On:** T-220
**Files:**
- `mvp/web/src/services/websocket.ts`
- `mvp/web/src/pages/ChatPage.tsx`

**Description:**
WS 断线重连 + LLM 超时提示 + 权限降级。

**Acceptance:**
- [ ] WS 断线 toast + 自动重连（3 次指数退避）
- [ ] 重连失败手动重试
- [ ] LLM 超时友好提示
- [ ] TC-376, TC-377, TC-378

---

## Summary

| Group | Tasks | Status |
|-------|-------|--------|
| G1 (parallel) | T-213, T-215, T-218 | done |
| G2 (parallel) | T-214, T-216, T-217, T-219 | done |
| G3 (sequential) | T-220 → T-221 | done |
| G4 (parallel) | T-222, T-223, T-224, T-225 | done |

## Execution Order

```
G1: T-213 (SessionPool) ─┬─→ G2: T-214 (WS集成) ─→ G3: T-220 (对话页) ─→ T-221 (报告页)
                          │                                         ─→ G4: T-224, T-225
    T-215 (用户API) ──────┤
                          │        T-216 (会话API) [after T-213]
    T-218 (Web脚手架) ────┤
                          └─→ G2: T-219 (场景页) [after T-215, T-218]
                                                                    G4: T-222 [after T-218]
                                                                        T-223 [after T-214]
```

---

# Phase: 项目精简 + Web 客户端重写 (R-143 ~ R-151)

> Generated: 2026-06-07

## Phase 1: 服务端精简（可并行）

### T-226: 删除 LiveKit 集成代码
**Status:** done
**Covers:** R-143
**Complexity:** medium
**Depends On:** none
**Files:**
- `mvp/server/src/livekit/` — 删除整个目录
- `mvp/server/src/server.ts` — 移除 LiveKit import 和路由
- `mvp/server/package.json` — 移除 `@livekit/rtc-node`, `livekit-server-sdk`

### T-227: 删除 Expo 客户端
**Status:** done
**Covers:** R-144
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/client/` — 删除整个目录
- `package.json` — workspaces 移除 `mvp/client`

### T-228: 删除 Vite Web + LiveKit 二进制
**Status:** done
**Covers:** R-145
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/web/` — 删除整个目录
- `mvp/livekit-bin/` — 删除目录
- `mvp/livekit-server.z*` — 删除文件
- `mvp/docker-compose.yml` — 删除文件

---

## Phase 2: 代码清理（依赖 Phase 1）

### T-229: 清理 server.ts 未使用代码
**Status:** done
**Covers:** R-146
**Complexity:** low
**Depends On:** T-226
**Files:**
- `mvp/server/src/server.ts` — 移除未使用的 import 和路由

---

## Phase 3: Web 客户端（顺序依赖）

### T-230: 创建 chat.html 基础框架
**Status:** done
**Covers:** R-147
**Complexity:** high
**Depends On:** T-226
**Files:**
- `mvp/server/chat.html` — 新建，用户向 AI 口语陪练页面
- `mvp/server/src/server.ts` — 新增 GET /chat 路由

### T-231: chat.html 场景选择 + 会话创建
**Status:** done
**Covers:** R-148
**Complexity:** medium
**Depends On:** T-230
**Files:**
- `mvp/server/chat.html` — 场景卡片 + CEFR 筛选 + 创建会话

### T-232: chat.html 语音对话页
**Status:** done
**Covers:** R-149
**Complexity:** high
**Depends On:** T-230
**Files:**
- `mvp/server/chat.html` — WebSocket 语音对话完整循环

### T-233: chat.html 会话报告页
**Status:** done
**Covers:** R-150
**Complexity:** medium
**Depends On:** T-232
**Files:**
- `mvp/server/chat.html` — 会话结束报告

---

## Phase 4: 验证

### T-234: 端到端验证 + 修复
**Status:** done
**Covers:** R-151
**Complexity:** medium
**Depends On:** T-226, T-227, T-228, T-229, T-230, T-231, T-232, T-233
**Files:**
- 验证精简后服务编译 + 启动正常
- 验证 /chat 完整对话流程
- 验证 /test 页面仍可用

---

## Summary

| Group | Tasks | Status |
|-------|-------|--------|
| G1 (parallel) | T-226, T-227, T-228 | done |
| G2 (sequential) | T-229 | done |
| G3 (sequential) | T-230 → T-231, T-232 → T-233 | done |
| G4 (final) | T-234 | done |

## Execution Order

```
Phase 1 (并行):
  T-226 (删除 LiveKit)
  T-227 (删除 Expo)
  T-228 (删除 Vite Web + 二进制)

Phase 2 (依赖 T-226):
  T-229 (清理 server.ts)

Phase 3 (依赖 T-226):
  T-230 (chat.html 基础框架)
    ├─→ T-231 (场景选择 + 会话)
    └─→ T-232 (语音对话页)
          └─→ T-233 (会话报告)

Phase 4 (依赖 ALL):
  T-234 (端到端验证)
```

---

## User Message Enhancement (test.html)

> Source: R-152 ~ R-157
> Design: devflow/design.md § User Message Enhancement

### T-235: CSS Additions for User Message Styles ✅
**Status:** done
**Covers:** R-152, R-153, R-154, R-155, R-156, R-157
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/test.html` — ~70 lines CSS before `</style>`

### T-236: encodeWAVBlob() Function ✅
**Status:** done
**Covers:** R-152
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/test.html` — new function after writeStr()

### T-237: send() Modifications for Blob URL ✅
**Status:** done
**Covers:** R-152
**Complexity:** low
**Depends On:** T-236
**Files:**
- `mvp/server/test.html` — currentBlobUrl variable + send() blob generation/cleanup

### T-238: addMessage() Refactoring ✅
**Status:** done
**Covers:** R-152, R-153
**Complexity:** low
**Depends On:** T-237
**Files:**
- `mvp/server/test.html` — new signature with blobUrl, user message routing

### T-239: buildUserMessage() Implementation ✅
**Status:** done
**Covers:** R-152, R-153, R-154, R-155, R-156
**Complexity:** high
**Depends On:** T-235, T-238
**Files:**
- `mvp/server/test.html` — structured user message builder

### T-240: Interaction Functions (replay, TTS, correction) ✅
**Status:** done
**Covers:** R-152, R-154, R-156, R-157
**Complexity:** medium
**Depends On:** T-239
**Files:**
- `mvp/server/test.html` — msgReplayOwn, msgUserTTS, msgToggleCorrection, msgConfirmCorrection, msgCancelCorrection

---

## 中文→英文 AI 润色 + 朗读按钮图标化 (R-158 ~ R-162)

> Source: R-158 ~ R-162
> Design: devflow/design.md § 中文→英文 AI 润色 + 朗读按钮图标化

### T-241: POST /test/polish API ✅
**Status:** done
**Covers:** R-158
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/src/server.ts` — new POST /test/polish endpoint

### T-242: POST /test/cn2en API ✅
**Status:** done
**Covers:** R-160
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/src/server.ts` — new POST /test/cn2en endpoint

### T-243: POST /test/suggest API ✅
**Status:** done
**Covers:** R-161
**Complexity:** low
**Depends On:** none
**Files:**
- `mvp/server/src/server.ts` — new POST /test/suggest endpoint

### T-244: 参考区 UI + 输入框按钮 ✅
**Status:** done
**Covers:** R-160, R-161
**Complexity:** medium
**Depends On:** none
**Files:**
- `mvp/server/test.html` — reference panel CSS/HTML/JS, suggest-btn CSS, "我想说…" "回复建议" buttons

### T-245: 场景 A "其实我想说的是…" ✅
**Status:** done
**Covers:** R-159
**Complexity:** medium
**Depends On:** T-241, T-244
**Files:**
- `mvp/server/test.html` — msgTogglePolish, msgConfirmPolish, msgCancelPolish, polish input/polished rows

### T-246: 场景 B "我想说…" + cn2en 调用 ✅
**Status:** done
**Covers:** R-160
**Complexity:** low
**Depends On:** T-242, T-244
**Files:**
- `mvp/server/test.html` — openWantSay(), showReferencePanel()

### T-247: 场景 C "回复建议" + suggest 调用 ✅
**Status:** done
**Covers:** R-161
**Complexity:** low
**Depends On:** T-243, T-244
**Files:**
- `mvp/server/test.html` — openReplySuggest(), showReferencePanel()

### T-248: 朗读按钮图标化 + ASR原文/修正文本 按钮 ✅
**Status:** done
**Covers:** R-162
**Complexity:** low
**Depends On:** T-245, T-246, T-247
**Files:**
- `mvp/server/test.html` — renderSpeakBtn(), AI/user toolbar icons, ASR original + speak, corrected text + speak

---
*Tracked by DevFlow. Do not edit manually.*
