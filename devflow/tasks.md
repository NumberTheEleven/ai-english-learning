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
**Status:** pending [P1]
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

*Tracked by DevFlow. Do not edit manually.*
