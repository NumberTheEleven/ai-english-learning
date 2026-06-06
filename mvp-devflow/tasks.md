# MVP v3.0 Development Tasks

> Generated: 2026-06-06
> Source: architecture.md v3.0
> Status: Active

---

## Phase 1: Project Skeleton + Demo Isolation

### T-101: Demo Directory Migration
**Status:** done
**Complexity:** low
**Depends On:** none
**Description:** Create `demo/` directory, move all existing src/, scripts/, e2e/, config files into it. Ensure demo still builds independently.
**Files:**
- `demo/src/` — existing src/ moved as-is
- `demo/scripts/`, `demo/e2e/` — moved
- `demo/package.json`, `demo/tsconfig.json`, `demo/next.config.ts`, `demo/drizzle.config.ts`, `demo/vitest.config.ts`, `demo/playwright.config.ts`, `demo/.env.local`

### T-102: Root Monorepo Workspace Setup
**Status:** done
**Complexity:** low
**Depends On:** T-101
**Description:** Convert root `package.json` to npm workspaces, define `demo`, `mvp/server`, `mvp/shared` workspaces.
**Files:**
- `package.json` — workspaces config

### T-103: MVP Server Scaffold (Hono + TypeScript)
**Status:** done
**Complexity:** low
**Depends On:** T-102
**Description:** Create `mvp/server/` with Hono, TypeScript strict mode, basic dev script.
**Files:**
- `mvp/server/package.json` — hono, @hono/node-server, typescript, tsx
- `mvp/server/tsconfig.json` — strict mode, path aliases
- `mvp/server/src/server.ts` — minimal Hono app with health endpoint
- `mvp/server/src/index.ts` — entry point

### T-104: MVP Shared Types Package
**Status:** done
**Complexity:** low
**Depends On:** T-102
**Description:** Create `mvp/shared/` for types shared between server and client.
**Files:**
- `mvp/shared/package.json`
- `mvp/shared/tsconfig.json`
- `mvp/shared/src/types/index.ts` — re-exports

### T-105: MVP Server Test Configuration
**Status:** done
**Complexity:** low
**Depends On:** T-103
**Description:** Vitest config for mvp/server with path aliases and coverage.
**Files:**
- `mvp/server/vitest.config.ts`
- `mvp/server/package.json` — vitest dependency + test scripts

---

## Phase 2: Database Schema + Redis

### T-201: Drizzle Schema — users, sessions, recordings
**Status:** done
**Complexity:** low
**Depends On:** T-103
**Description:** Core user/session tables. sessions links to users, recordings stores full conversation history per session.
**Files:**
- `mvp/server/src/db/schema.ts` — users, sessions, recordings tables

### T-202: Drizzle Schema — learner_profiles (JSONB)
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Learner capability profile with JSONB columns for vocabulary mastery, grammar weaknesses, pronunciation weaknesses.
**Files:**
- `mvp/server/src/db/schema.ts` — learner_profiles table (JSONB: vocab_mastery, grammar_weakness, pronunciation_weakness)

### T-203: Drizzle Schema — learning_records
**Status:** done
**Complexity:** low
**Depends On:** T-103
**Description:** Per-session evaluation summary: pronunciation avg, fluency avg, grammar error density, trend snapshot.
**Files:**
- `mvp/server/src/db/schema.ts` — learning_records table

### T-204: Drizzle Schema — courses, course_stages, scenarios
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Course hierarchy (Course → Stage → Scenario). Scenarios contain TeachingPhase[] as JSONB.
**Files:**
- `mvp/server/src/db/schema.ts` — courses, course_stages, scenarios tables

### T-205: Drizzle Schema — teaching_decisions
**Status:** done
**Complexity:** low
**Depends On:** T-103
**Description:** Teaching engine strategy decision log. Every turn: strategy JSON + input snapshot + reasoning.
**Files:**
- `mvp/server/src/db/schema.ts` — teaching_decisions table

### T-206: Drizzle Schema — user_course_progress
**Status:** done
**Complexity:** low
**Depends On:** T-103
**Description:** User progress through course stages, unlock status, last session date.
**Files:**
- `mvp/server/src/db/schema.ts` — user_course_progress table

### T-207: Database Migrations + Seed Script
**Status:** done
**Complexity:** medium
**Depends On:** T-201, T-202, T-203, T-204, T-205, T-206
**Description:** Generate Drizzle migration, create seed script with 6 scenario definitions (IELTS Part 2, TOEFL Independent, Daily English, Travel, Business, Interview).
**Files:**
- `mvp/server/drizzle.config.ts`
- `mvp/server/src/db/migrations/` — generated
- `mvp/server/src/db/seed.ts` — scenario + course seed data
- `mvp/server/package.json` — db:migrate, db:seed scripts

### T-208: Redis Connection + Agenda Data Model
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Redis client setup, TeachingAgenda data model with get/set/update operations.
**Files:**
- `mvp/server/src/agenda/redis-client.ts` — Redis connection (ioredis)
- `mvp/server/src/agenda/types.ts` — TeachingAgenda type definition
- `mvp/server/src/agenda/agenda-service.ts` — CRUD operations

---

## Phase 3: Adapter Layer (Multi-Provider)

### T-301: LlmProvider Interface + ClaudeAdapter
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Abstract LLM provider interface with generate() and stream(). ClaudeAdapter using @langchain/anthropic for Sonnet/Opus models.
**Files:**
- `mvp/server/src/adapters/types.ts` — LlmProvider, AsrProvider, TtsProvider interfaces
- `mvp/server/src/adapters/llm/claude.adapter.ts` — Claude Sonnet 4.6 + Opus 4.8

### T-302: OpenAIAdapter
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** GPT-5.5 Instant adapter for text evaluator and safety guard (demo mode).
**Files:**
- `mvp/server/src/adapters/llm/openai.adapter.ts`

### T-303: DeepSeekAdapter
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** DeepSeek V4-Pro + V4-Flash for prod mode. OpenAI-compatible API.
**Files:**
- `mvp/server/src/adapters/llm/deepseek.adapter.ts`

### T-304: GlmAdapter
**Status:** deferred
**Complexity:** low
**Depends On:** T-103
**Description:** GLM-4.7-Flash (free) for prod safety guard. Deferred to later phase (P1 priority).
**Files:**
- `mvp/server/src/adapters/llm/glm.adapter.ts`

### T-305: ASR Provider — DeepgramAdapter
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Deepgram Nova-3 WebSocket streaming ASR with interim/final transcript events.
**Files:**
- `mvp/server/src/adapters/asr/deepgram.adapter.ts`

### T-306: TTS Provider — CartesiaAdapter
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Cartesia Sonic 3.5 streaming TTS (TTFB 40ms). PCM audio output.
**Files:**
- `mvp/server/src/adapters/tts/cartesia.adapter.ts`

### T-307: Pronunciation Provider — AzureSpeechAdapter
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** Azure Speech Assessment API: accuracy/fluency/completeness/prosody + phoneme-level errors.
**Files:**
- `mvp/server/src/adapters/pronunciation/azure.adapter.ts`

### T-308: Provider Factory
**Status:** done
**Complexity:** low
**Depends On:** T-301, T-302, T-303, T-305, T-306, T-307
**Description:** Factory that selects providers based on environment (DEMO vs PROD) via env vars.
**Files:**
- `mvp/server/src/adapters/factory.ts`

---

## Phase 4: WebSocket Communication Layer

### T-401: Hono WebSocket Server
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** WebSocket upgrade handler, connection management (connect/disconnect/heartbeat), room/session mapping.
**Files:**
- `mvp/server/src/ws/ws-manager.ts` — WebSocket server + connection pool + SessionPipeline lifecycle
- `mvp/server/src/pipeline/session-pipeline.ts` — per-session ASR+TTS bridge orchestration
- `mvp/server/src/server.ts` — Hono + WebSocket integration + graceful shutdown

### T-402: WebSocket Message Protocol
**Status:** done
**Complexity:** low
**Depends On:** T-103
**Description:** Define message types: audio_chunk (up/down), barge_in, transcript (interim/final), tts_stream, session_event.
**Files:**
- `mvp/server/src/ws/protocol.ts` — Zod schemas for all message types

### T-403: Audio Chunk Transport
**Status:** done
**Complexity:** medium
**Depends On:** T-401
**Description:** PCM audio chunk send/receive, buffering, format negotiation (sample rate, bit depth).
**Files:**
- `mvp/server/src/ws/audio-transport.ts` — encode/decode + AudioBufferAccumulator + AudioFormat

### T-404: ASR Streaming Integration
**Status:** done
**Complexity:** high
**Depends On:** T-401, T-305
**Description:** Bridge client audio → Deepgram WebSocket → interim/final transcripts → push to client via WebSocket. Handle finalized text (≥800ms pause).
**Files:**
- `mvp/server/src/pipeline/asr-bridge.ts` — per-session ASR bridge with finalized text detection

### T-405: TTS Streaming Integration
**Status:** done
**Complexity:** medium
**Depends On:** T-401, T-306
**Description:** Text → Cartesia → PCM chunks → WebSocket push to client. Support sentence-by-sentence streaming.
**Files:**
- `mvp/server/src/pipeline/tts-bridge.ts` — per-session TTS bridge with sentence splitting + interruption strategy

---

## Phase 5: LangGraph State + Main Line Orchestration

### T-501: v3.0 State Definition
**Status:** done
**Complexity:** medium
**Depends On:** T-103
**Description:** LangGraph Annotation with v3.0 fields: turnInput, evaluationResults, teachingEngineOutput (strategy JSON), assembledPrompt, sessionMeta, teachingContext.
**Files:**
- `mvp/server/src/agents/state.ts` — MainLineAnnotation with 19+ fields

### T-502: Main Line StateGraph Skeleton
**Status:** done
**Complexity:** high
**Depends On:** T-501
**Description:** 6-node pipeline: evaluators (parallel) → teachingEngine → promptAssembly → conversationTutor → safetyGuard. Conditional routing + retry logic.
**Files:**
- `mvp/server/src/agents/graph.ts` — StateGraph with parallel evaluators + conditional edges
- `mvp/server/src/agents/nodes/*.ts` — all 6 node implementations

### T-503: PG Checkpointer
**Status:** done
**Complexity:** medium
**Depends On:** T-502, T-201
**Description:** LangGraph PostgresSaver for state persistence. Enables breakpoint recovery.
**Files:**
- `mvp/server/src/agents/checkpointer.ts` — PostgresSaver init/get/close

### T-504: WebSocket → LangGraph Bridge
**Status:** done
**Complexity:** high
**Depends On:** T-401, T-502
**Description:** GraphRunner class that takes finalized text → invokes LangGraph graph → returns AI response for TTS. Wired into SessionPipeline.
**Files:**
- `mvp/server/src/agents/graph-runner.ts` — per-session graph invocation
- `mvp/server/src/pipeline/session-pipeline.ts` — updated to use GraphRunner

---

## Phase 6: 6 Agent Implementations

### T-601: Text Evaluator Agent
**Status:** done
**Complexity:** medium
**Depends On:** T-301, T-501
**Description:** LLM-based grammar/word-choice analysis. Max 5 errors per turn. Structured JSON output with error type, original text, correction, Chinese explanation.
**Files:**
- `mvp/server/src/agents/nodes/text-evaluator.node.ts`
- `mvp/server/src/prompts/text-evaluator.system.ts`

### T-602: Pronunciation Evaluator Agent
**Status:** done
**Complexity:** medium
**Depends On:** T-307, T-501
**Description:** Azure Speech Assessment integration. Returns accuracy/fluency/completeness/prosody/overall + phoneme errors. Placeholder until audio buffer wired.
**Files:**
- `mvp/server/src/agents/nodes/pronunciation-evaluator.node.ts`

### T-603: Teaching Engine Agent
**Status:** done
**Complexity:** high
**Depends On:** T-301, T-501
**Description:** LLM strategy decision. Inputs: evaluation results + Agenda + conversation history. Outputs: strategy JSON (answer_question/active_correction/expression_upgrade/follow_up_question).
**Files:**
- `mvp/server/src/agents/nodes/teaching-engine.node.ts`
- `mvp/server/src/prompts/teaching-engine.system.ts`

### T-604: Prompt Assembly Function
**Status:** done
**Complexity:** low
**Depends On:** T-603
**Description:** Pure function (<1ms). Assembles: system prompt + strategy JSON + scenario config + Agenda + conversation history → complete prompt string for Conversation Tutor.
**Files:**
- `mvp/server/src/agents/nodes/prompt-assembly.node.ts`
- `mvp/server/src/prompts/conversation-tutor.system.ts` — base prompt

### T-605: Conversation Tutor Agent
**Status:** done
**Complexity:** medium
**Depends On:** T-301, T-604
**Description:** Consumes assembled prompt, generates natural dialogue response. CEFR-constrained vocabulary/grammar.
**Files:**
- `mvp/server/src/agents/nodes/conversation-tutor.node.ts`

### T-606: Safety Guard Agent
**Status:** done
**Complexity:** low
**Depends On:** T-302, T-501
**Description:** Content safety check: hallucination, appropriateness, topic drift. Retry up to 2 times, fail-open strategy.
**Files:**
- `mvp/server/src/agents/nodes/safety-guard.node.ts`
- `mvp/server/src/prompts/safety-guard.system.ts`

---

## Phase 7: Proactive Analysis Line

### T-701: Proactive Analysis Line Trigger
**Status:** done
**Complexity:** high
**Depends On:** T-404, T-601
**Description:** Hybrid trigger: every 1-2 complete sentences OR every 4 seconds (whichever first). 4-second timeout → abandon. Completely parallel to main line.
**Files:**
- `mvp/server/src/agents/proactive/proactive-trigger.ts` — ProactiveTrigger class
- `mvp/server/src/agents/proactive/sentence-detector.ts` — SentenceDetector class

### T-702: Interrupt Decision Logic
**Status:** done
**Complexity:** medium
**Depends On:** T-701
**Description:** Problem severity assessment (critical/moderate/none). Wait for natural break point (sentence end / >150ms pause) before interrupting.
**Files:**
- `mvp/server/src/agents/proactive/interrupt-decision.ts` — evaluateInterrupt()

### T-703: Main Line Conflict Resolution
**Status:** done
**Complexity:** high
**Depends On:** T-702, T-502
**Description:** Handle conflicts: proactive still running when main line triggers → discard proactive result. Dedup when both lines detect same problem. Proactive interrupt takes priority.
**Files:**
- `mvp/server/src/agents/proactive/conflict-handler.ts` — resolveConflict()

### T-704: CODE_SWITCH Detection
**Status:** done
**Complexity:** low
**Depends On:** T-701
**Description:** Chinese Unicode range detection (一-鿿). Short (<10 chars) vs long (≥10 chars) classification. Teaching approach selection based on CEFR level.
**Files:**
- `mvp/server/src/agents/proactive/code-switch.ts` — detectCodeSwitch()

---

## Phase 8: Teaching Agenda System

### T-801: TeachingAgenda Data Model
**Status:** done
**Complexity:** medium
**Depends On:** T-208
**Description:** Redis hash schema: progress (currentPhase, phaseProgress), activeFocus (vocabulary[], grammarPoint), userSnapshot (fatigue, engagement), decisions (difficultyDelta, shouldWrapup), ledger (covered topics).
**Files:**
- `mvp/server/src/agenda/types.ts` — TeachingAgenda interface

### T-802: Teaching Strategist Agent
**Status:** done
**Complexity:** high
**Depends On:** T-301, T-801
**Description:** Async LLM agent. Runs every 5-8 rounds. Reads full history + recent scores + current Agenda + scenario plan. Outputs: updated Agenda (phase transitions, new focus points, difficulty adjustments).
**Files:**
- `mvp/server/src/prompts/teaching-strategist.system.ts` — system prompt (agent node to be wired in integration)

### T-803: Agenda Read/Write Interface
**Status:** done
**Complexity:** medium
**Depends On:** T-801, T-802
**Description:** Read: every turn (Teaching Engine reads current Agenda). Write: every 5-8 rounds (Strategist updates). Non-blocking reads, async writes.
**Files:**
- `mvp/server/src/agenda/agenda-service.ts` — createAgenda, getAgenda, updateAgenda, patchAgenda

### T-804: Phase Progression Logic
**Status:** done
**Complexity:** medium
**Depends On:** T-803
**Description:** Auto phase transitions: Warmup (2-3 rounds) → Core-1 → Core-2 → Wrapup. Based on Agenda coverage, time limits, fatigue indicators.
**Files:**
- `mvp/server/src/agenda/phase-progression.ts` — evaluatePhaseTransition()

### T-805: Scenario Config Loader
**Status:** done
**Complexity:** medium
**Depends On:** T-204, T-801
**Description:** Load scenario from DB → parse TeachingPhase[] → generate initial Agenda for session.
**Files:**
- `mvp/server/src/agenda/scenario-loader.ts` — loadScenario(), createInitialAgenda()

---

## Phase 9: Session Lifecycle

### T-901: Session Initialization
**Status:** done
**Complexity:** medium
**Depends On:** T-201, T-202, T-803
**Description:** Create session in PG → load learner profile → load scenario config → Strategist generates initial Agenda → Tutor generates opening line.
**Files:**
- `mvp/server/src/session/session-init.ts` — initSession()

### T-902: Session Phase State Machine
**Status:** done
**Complexity:** medium
**Depends On:** T-502, T-804
**Description:** Init → Warmup → Core → Wrapup → Report. State transitions driven by Agenda + Strategist decisions.
**Files:**
- `mvp/server/src/session/phase-machine.ts` — evaluateSessionPhase()

### T-903: Wrapup Trigger Conditions
**Status:** done
**Complexity:** medium
**Depends On:** T-902
**Description:** Trigger wrapup when: topic sufficiently covered, session duration ~15-20 min, sustained fatigue >0.7, Agenda pending items exhausted.
**Files:**
- `mvp/server/src/session/wrapup-triggers.ts` — evaluateWrapup()

### T-904: Breakpoint Recovery
**Status:** done
**Complexity:** medium
**Depends On:** T-503, T-801
**Description:** On WebSocket disconnect: PG Checkpointer preserves state. On reconnect: restore LangGraph state + Redis Agenda + conversation history. Tutor generates "Let's continue..." message.
**Files:**
- `mvp/server/src/session/recovery.ts` — recoverSession()

### T-905: Session End Report
**Status:** done
**Complexity:** high
**Depends On:** T-902
**Description:** Aggregate session data: pronunciation summary, grammar error distribution, fluency trend, teaching coverage, personalized improvement suggestions. Persist as learning_record.
**Files:**
- `mvp/server/src/session/session-report.ts` — generateSessionReport()

### T-906: Learner Profile Incremental Update
**Status:** done
**Complexity:** medium
**Depends On:** T-202, T-905
**Description:** After session end: merge new vocabulary/grammar/pronunciation data into learner_profiles. Update mastery states (learning → familiar → mastered).
**Files:**
- `mvp/server/src/session/profile-update.ts` — updateLearnerProfile()

---

## Phase 10: Barge-in + Client Audio

### T-1001: Client-Side VAD
**Status:** done
**Complexity:** medium
**Depends On:** T-401
**Description:** Web Audio API voice activity detection. RMS threshold-based. Triggers barge_in when user starts speaking during AI playback.
**Files:**
- `mvp/server/src/pipeline/client-vad.ts` — server-side protocol + VADConfig + processVADEvent()

### T-1002: barge_in Signal Handling
**Status:** done
**Complexity:** medium
**Depends On:** T-401, T-1001
**Description:** Client sends barge_in via WebSocket → server stops TTS push → enters listening mode → resumes ASR pipeline.
**Files:**
- `mvp/server/src/pipeline/barge-in-handler.ts` — handleBargeIn()

### T-1003: TTS Interruption Strategy
**Status:** done
**Complexity:** medium
**Depends On:** T-1002
**Description:** <30% spoken: stop immediately. 30-70%: wait 300ms then stop. >70%: finish current sentence. Track TTS playback progress server-side.
**Files:**
- `mvp/server/src/pipeline/tts-bridge.ts` — TTSBridge.interrupt() (implemented in Phase 4)

### T-1004: Echo Handling
**Status:** done
**Complexity:** low
**Depends On:** T-1001
**Description:** MVP: recommend headphones, document limitation. Prod: WebRTC AEC. Server-side echo detection for quality monitoring.
**Files:**
- `mvp/server/src/pipeline/echo-handler.ts` — EchoMonitor class

---

## Phase 11: Web Frontend (Expo/React Native Web) — COMPLETE

> 基于 R-081 ~ R-092 需求，开发 Expo/React Native Web 全功能 MVP 前端。
> Tech stack: Expo SDK 52 + React 18.3.1 + React Native 0.76.9 + Expo Router

### T-1101: Design Token System + Contexts
**Status:** done
**Complexity:** medium
**Depends On:** T-104
**Description:** Theme system with light/dark themes, AuthContext with AsyncStorage persistence. 14 semantic color tokens, 6 typography levels, 8 spacing values (4px base), border radii, shadows.
**Files:**
- `mvp/client/src/design/tokens.ts` — ThemeColors, Typography, Spacing, lightTheme, darkTheme
- `mvp/client/src/contexts/ThemeContext.tsx` — system scheme detection, toggleTheme
- `mvp/client/src/contexts/AuthContext.tsx` — nickname + CEFR level persistence

### T-1102: Type Definitions
**Status:** done
**Complexity:** low
**Depends On:** T-1101
**Description:** Shared types for API (ScenarioInfo, SessionConfig, Correction with 4 types) and WebSocket protocol (6 server + 3 client message types).
**Files:**
- `mvp/client/src/types/api.ts`
- `mvp/client/src/types/ws.ts`

### T-1103: HTTP + WebSocket Services
**Status:** done
**Complexity:** medium
**Depends On:** T-1102
**Description:** HttpService with get/post and typed endpoints. WebSocketService with auto-reconnect (exponential backoff, max 5), 30s heartbeat, typed handler Map, connect/on/off/send/close.
**Files:**
- `mvp/client/src/services/http.service.ts`
- `mvp/client/src/services/websocket.service.ts`

### T-1104: Audio Capture + Playback Services
**Status:** done
**Complexity:** medium
**Depends On:** T-1102
**Description:** AudioCapture: getUserMedia→AudioContext(16kHz)→ScriptProcessor→resample→Int16→base64. TTSPlayback: base64 decode→AudioBuffer(24kHz)→sequential playback queue→interrupt support.
**Files:**
- `mvp/client/src/services/audio/capture.ts`
- `mvp/client/src/services/audio/playback.ts`

### T-1105: Voice Chat State Machine Hook
**Status:** done
**Complexity:** high
**Depends On:** T-1103, T-1104
**Description:** Central hook managing WebSocket + AudioCapture + TTSPlayback lifecycle. 7-state machine: idle→connecting→ready→listening→processing→playing→error. Returns status, messages, sessionId, startSession, startListening, stopListening, bargeIn, endSession.
**Files:**
- `mvp/client/src/hooks/useVoiceChat.ts`

### T-1106: Navigation + Root Layout
**Status:** done
**Complexity:** medium
**Depends On:** T-1101
**Description:** Expo Router file-based routing. Root layout with ThemeProvider + AuthProvider wrappers, Stack navigator. Tab navigator with 首页/进度/设置, themed tab bar.
**Files:**
- `mvp/client/app/_layout.tsx`
- `mvp/client/app/(tabs)/_layout.tsx`

### T-1107: Login Page
**Status:** done
**Complexity:** low
**Depends On:** T-1106
**Description:** Centered card (max-width 400px) with logo, title, subtitle, nickname input, CTA button. Auto-redirect to tabs if logged in. Disabled button when input empty.
**Files:**
- `mvp/client/app/login.tsx`

### T-1108: Home Page (Scenario Selection)
**Status:** done
**Complexity:** medium
**Depends On:** T-1103, T-1106
**Description:** Greeting header with username + CEFR badge. CEFR level selector (A1-C2 pill buttons). Scenario grid with ScenarioCard components. Loading/error states. On card press: create session → navigate to /chat.
**Files:**
- `mvp/client/app/(tabs)/index.tsx`
- `mvp/client/src/hooks/useScenarios.ts`
- `mvp/client/src/components/ScenarioCard.tsx`

### T-1109: Voice Chat Page
**Status:** done
**Complexity:** high
**Depends On:** T-1105, T-1106
**Description:** Header with scenario name + phase label, "结束对话" button. ConnectionStatus bar, ChatList with auto-scroll, bottom controls (InterruptButton + MicButton). WebSocket connect on mount, cleanup on unmount.
**Files:**
- `mvp/client/app/chat.tsx`

### T-1110: Session Report Page
**Status:** done
**Complexity:** medium
**Depends On:** T-1106
**Description:** Stats cards (correction count, grammar count). ErrorDistribution bar chart, CorrectionList detail. AI-generated improvement suggestions based on error count. "返回首页" + "再来一轮" buttons.
**Files:**
- `mvp/client/app/report.tsx`

### T-1111: Progress Dashboard Page
**Status:** done
**Complexity:** medium
**Depends On:** T-1106
**Description:** Empty state with icon + message + CTA button. Placeholder stats cards and CEFRProgressBar (data: 0). Ready for data integration when learning_records API is available.
**Files:**
- `mvp/client/app/(tabs)/progress.tsx`
- `mvp/client/src/components/StatsCard.tsx`
- `mvp/client/src/components/CEFRProgressBar.tsx`

### T-1112: Settings Page
**Status:** done
**Complexity:** low
**Depends On:** T-1106
**Description:** Nickname edit with save, CEFR level selector, dark/light mode toggle, logout with Alert confirmation, version info.
**Files:**
- `mvp/client/app/(tabs)/settings.tsx`

### T-1113: Chat UI Components
**Status:** done
**Complexity:** medium
**Depends On:** T-1101
**Description:** ChatBubble (user: blue right-aligned, AI: gray left-aligned with label, interim: italic+opacity). ChatList (ScrollView, auto-scroll). MicButton (80x80 circle, 4 visual states with pulse ring). InterruptButton (yellow pill, visible only when playing). ConnectionStatus (colored dot + Chinese label).
**Files:**
- `mvp/client/src/components/ChatBubble.tsx`
- `mvp/client/src/components/ChatList.tsx`
- `mvp/client/src/components/MicButton.tsx`
- `mvp/client/src/components/InterruptButton.tsx`
- `mvp/client/src/components/ConnectionStatus.tsx`

### T-1114: Correction Display Components
**Status:** done
**Complexity:** low
**Depends On:** T-1101
**Description:** CorrectionList: original (strikethrough red)→correction (green bold), type badge in Chinese, explanation. Empty: "没有发现错误，很棒！". ErrorDistribution: horizontal bar chart with type colors (grammar=red, word_choice=amber, collocation=blue, expression=purple).
**Files:**
- `mvp/client/src/components/correction/CorrectionList.tsx`
- `mvp/client/src/components/correction/ErrorDistribution.tsx`

### T-1115: Dependencies + TypeScript Verification
**Status:** done
**Complexity:** low
**Depends On:** T-1101~T-1114
**Description:** npm install all Expo SDK 52 dependencies. Fix TypeScript compilation errors (import paths, calc()→percentage, WebSocket handler types, useTheme re-export). Zero type errors.
**Files:**
- `mvp/client/package.json`
- `mvp/client/tsconfig.json`
- `mvp/client/app.json`
- `mvp/client/.env.local`

---

## Phase 12: Testing Infrastructure

### T-1201: Mock Helpers
**Status:** done
**Complexity:** medium
**Depends On:** T-105
**Description:** Mock LLM responses, mock ASR/TTS adapters, in-memory Redis mock, test DB fixtures.
**Files:**
- `mvp/server/src/__tests__/helpers/mock-llm.ts` — MockLLMAdapter + MOCK_RESPONSES
- `mvp/server/src/__tests__/helpers/mock-adapters.ts` — MockASRProvider, MockTTSProvider, MockPronunciationProvider
- `mvp/server/src/__tests__/helpers/mock-redis.ts` — MockRedis (in-memory)

### T-1202: Agent Unit Tests
**Status:** partial
**Complexity:** high
**Depends On:** T-601, T-602, T-603, T-604, T-605, T-606, T-1201
**Description:** Unit tests for all 6 agents. Test prompt construction, JSON output parsing, error handling, edge cases.
**Files:**
- `mvp/server/src/__tests__/prompt-assembly.test.ts` — placeholder tests created

### T-1203: Proactive Analysis Line Integration Tests
**Status:** partial
**Complexity:** high
**Depends On:** T-701, T-702, T-703, T-704, T-1201
**Description:** Test trigger logic, timeout handling, conflict resolution, CODE_SWITCH detection.
**Files:**
- `mvp/server/src/__tests__/code-switch.test.ts` — placeholder tests created

### T-1204: Main Line Pipeline Integration Tests
**Status:** pending
**Complexity:** high
**Depends On:** T-502, T-503, T-504, T-1201
**Description:** Test full main line: text evaluation → pronunciation evaluation → teaching engine → prompt assembly → conversation tutor → safety guard.
**Files:**
- `mvp/server/src/agents/__tests__/main-line.test.ts`

### T-1205: Session Lifecycle Integration Tests
**Status:** pending
**Complexity:** medium
**Depends On:** T-901, T-902, T-903, T-904, T-905, T-906, T-1201
**Description:** Test init → warmup → core → wrapup → report flow, breakpoint recovery, profile updates.
**Files:**
- `mvp/server/src/session/__tests__/lifecycle.test.ts`

### T-1206: WebSocket Communication Integration Tests
**Status:** pending
**Complexity:** medium
**Depends On:** T-401, T-402, T-403, T-404, T-405, T-1201
**Description:** Test WebSocket connection, audio chunk transport, ASR streaming, TTS streaming, barge_in signaling.
**Files:**
- `mvp/server/src/ws/__tests__/ws-server.test.ts`
- `mvp/server/src/ws/__tests__/audio-transport.test.ts`

---

## Task Summary

| Phase | Tasks | Status |
|---|---|---|
| 1. Skeleton + Isolation | T-101 ~ T-105 | done |
| 2. Database + Redis | T-201 ~ T-208 | done |
| 3. Adapter Layer | T-301 ~ T-308 | done (T-304 deferred) |
| 4. WebSocket Communication | T-401 ~ T-405 | done |
| 5. LangGraph Skeleton | T-501 ~ T-504 | done |
| 6. 6 Agents | T-601 ~ T-606 | done |
| 7. Proactive Analysis Line | T-701 ~ T-704 | done |
| 8. Agenda System | T-801 ~ T-805 | done |
| 9. Session Lifecycle | T-901 ~ T-906 | done |
| 10. Barge-in + Client Audio | T-1001 ~ T-1004 | done |
| 11. Web Frontend | T-1101 ~ T-1115 | done |
| 12. Testing | T-1201 ~ T-1206 | partial (mocks + placeholders) |
| **Total** | **69 tasks** | **Server + Frontend complete** |

---

*Generated from architecture.md v3.0. Tracked by DevFlow.*
