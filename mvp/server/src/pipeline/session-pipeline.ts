/**
 * Session Pipeline
 * Manages per-session ASR + TTS bridges and routes WebSocket messages
 * One instance per active WebSocket connection
 */

import { ASRBridge } from "./asr-bridge.js";
import { TTSBridge, PlaybackResult } from "./tts-bridge.js";
import { WebSocketManager } from "../ws/ws-manager.js";
import { GraphRunner, GraphRunnerConfig } from "../agents/graph-runner.js";
import { getProviderFactory } from "../adapters/factory.js";
import type { SessionMeta, AgendaSnapshot } from "../agents/state.js";
import { recommendTopic, RecommendedTopic } from "../agenda/topic-recommender.js";
import {
  createVADState,
  getDefaultServerVADConfig,
  rmsFromBase64,
  detectSpeechStart,
} from "./vad.js";
import type { VADState, VADConfig } from "./vad.js";
import { extractErrors, recordTurnErrors, type ErrorSnapshot } from "./error-recorder.js";
import { shouldRefresh, resetRefreshCounter, refreshAgenda } from "./strategist-refresh.js";
import { consolidateSessionKG, type SessionErrorSummary } from "./kg-updater.js";

export interface SessionPipelineConfig {
  sessionId: number;
  userId: number;
  scenarioId?: string;
  scenarioName?: string;
  aiRole?: string;
  cefrLevel?: string;
}

/**
 * Session Pipeline — created per WebSocket session
 *
 * Lifecycle:
 *   1. Constructor → creates ASR + TTS bridges + GraphRunner
 *   2. start()     → starts ASR session, wires finalized text → GraphRunner
 *   3. onAudio()   → forwards audio chunks to ASR
 *   4. onBargeIn() → interrupts TTS playback
 *   5. destroy()   → stops ASR, cleans up resources
 */
export class SessionPipeline {
  private sessionId: number;
  private userId: number;

  private asrBridge: ASRBridge;
  private ttsBridge: TTSBridge;
  private wsManager: WebSocketManager;
  private graphRunner: GraphRunner;

  // Server-side VAD for barge-in detection
  private vadState: VADState;
  private vadConfig: VADConfig;

  // Topic recommendation
  private recommendedTopic: RecommendedTopic | null = null;
  private topicInitPromise: Promise<void> = Promise.resolve();

  // Teaching strategist: L1 error accumulation, L3 session summary
  private sessionErrors: ErrorSnapshot[] = [];
  private sessionErrorSummary: SessionErrorSummary[] = [];

  // Run ID counter for cancelable submission — incremented on each new finalized text.
  // When a run completes but the counter has moved on, its result is discarded (stale).
  private currentRunId = 0;

  constructor(
    config: SessionPipelineConfig,
    wsManager: WebSocketManager,
  ) {
    this.sessionId = config.sessionId;
    this.userId = config.userId;
    this.wsManager = wsManager;

    // Initialize server-side VAD for barge-in detection
    this.vadState = createVADState();
    this.vadConfig = getDefaultServerVADConfig();

    // Create per-session bridges
    const asrProvider = getProviderFactory().getASR();
    this.asrBridge = new ASRBridge(
      { sessionId: this.sessionId },
      this.wsManager,
      asrProvider,
    );
    this.ttsBridge = new TTSBridge(
      { sessionId: this.sessionId },
      this.wsManager,
    );

    // Create GraphRunner with session metadata
    const sessionMeta: SessionMeta = {
      sessionId: this.sessionId,
      userId: this.userId,
      scenarioId: config.scenarioId || "daily-english",
      scenarioName: config.scenarioName || "Daily Conversation",
      aiRole: config.aiRole || "Friendly conversation partner",
      cefrLevel: config.cefrLevel || "B1",
      sessionPhase: "warmup",
      startedAt: Date.now(),
    };

    this.graphRunner = new GraphRunner({
      sessionMeta,
      agenda: null, // Will be loaded from Redis when agenda system is wired
    });

    // Kick off topic recommendation (async, don't block construction)
    this.topicInitPromise = this.initTopic();
  }

  /**
   * Start the session pipeline
   * Initializes ASR and wires finalized text → GraphRunner → TTS
   */
  async start(): Promise<void> {
    await this.asrBridge.start();

    // Wait for topic recommendation to complete
    await this.topicInitPromise;

    // Inject topic info into session meta if a topic was recommended
    if (this.recommendedTopic) {
      this.graphRunner.updateSessionMeta({
        topicInfo: {
          title: this.recommendedTopic.title,
          objective: this.recommendedTopic.objective,
          sampleOpening: this.recommendedTopic.sampleOpening,
          vocabulary: this.recommendedTopic.vocabulary,
          grammar: this.recommendedTopic.grammar,
          difficulty: this.recommendedTopic.difficulty,
        },
      });
    }

    // Wire finalized text → GraphRunner → TTS
    this.asrBridge.onFinalizedText(async (enriched) => {
      const myRunId = ++this.currentRunId;
      console.log(
        `[session-pipeline] Finalized (run=${myRunId}): ` +
        `"${enriched.text.slice(0, 80)}${enriched.text.length > 80 ? "..." : ""}" ` +
        `(confidence: ${enriched.overallConfidence.toFixed(2)})`
      );

      try {
        // Run the main line pipeline with enriched transcript
        const result = await this.graphRunner.run(enriched);

        // If session was stopped while we were waiting, discard
        if (!this.asrBridge.running) {
          console.log(`[session-pipeline] Run ${myRunId} discarded — session stopped`);
          return;
        }

        // If a newer submission arrived while we were waiting, discard this result
        if (myRunId !== this.currentRunId) {
          console.log(`[session-pipeline] Run ${myRunId} discarded — superseded by run ${this.currentRunId}`);
          return;
        }

        if (result.error) {
          console.warn(`[session-pipeline] Pipeline warning: ${result.error}`);
        }

        // L1: Record turn errors to DB (sync, <50ms)
        const errors = extractErrors(result);
        if (errors.grammarErrors.length > 0 || errors.phonemeErrors.length > 0) {
          recordTurnErrors(this.userId, errors).catch((err) =>
            console.error("[session-pipeline] L1 error recording failed:", err),
          );
        }
        this.sessionErrors.push(errors);

        // Accumulate session-level error summary for L3
        for (const g of errors.grammarErrors) {
          this.sessionErrorSummary.push({
            userId: this.userId,
            nodeType: "grammar",
            nodeKey: g.type,
            sessionErrorCount: 1,
          });
        }
        for (const p of errors.phonemeErrors) {
          this.sessionErrorSummary.push({
            userId: this.userId,
            nodeType: "phoneme",
            nodeKey: p.phoneme,
            sessionErrorCount: 1,
          });
        }

        // L2: Async agenda refresh (fire-and-forget, every 3-5 rounds)
        const currentRound = this.graphRunner.currentRound;
        if (shouldRefresh(errors, currentRound)) {
          refreshAgenda({
            sessionId: this.sessionId,
            userId: this.userId,
            cefrLevel: this.graphRunner.sessionMeta.cefrLevel,
            scenarioId: this.graphRunner.sessionMeta.scenarioId,
            currentPhase: this.graphRunner.sessionMeta.sessionPhase,
            roundIndex: currentRound,
            recentErrors: this.sessionErrors.slice(-3),
            fatigueIndicator: 0.3,
            topicCoverage: {
              vocabulary: [],
              grammar: [],
            },
          })
            .catch((err) => console.error("[session-pipeline] L2 refresh failed:", err))
            .finally(() => resetRefreshCounter(currentRound));
        }

        // Speak the AI response via TTS
        if (result.aiResponse) {
          console.log(`[session-pipeline] AI response: "${result.aiResponse.slice(0, 80)}..."`);
          const playback = await this.speak(result.aiResponse);
          console.log(`[session-pipeline] Playback: heard=${playback.heardSentences.length} unheard=${playback.unheardSentences.length} interrupted=${playback.wasInterrupted}`);
        }
      } catch (err) {
        if (!this.asrBridge.running || myRunId !== this.currentRunId) {
          console.log(`[session-pipeline] Run ${myRunId} error discarded — session stopped or superseded`);
          return;
        }
        console.error("[session-pipeline] Pipeline error:", err);
        // Graceful fallback
        await this.speak("Sorry, could you say that again?").catch(() => {});
      } finally {
        // Notify ASRBridge only if this run is still current (not superseded)
        if (myRunId === this.currentRunId) {
          this.asrBridge.notifyComplete();
        }
      }
    });

    console.log(`[session-pipeline] Started for session ${this.sessionId}`);
  }

  /**
   * Handle incoming audio chunk from client
   *
   * When TTS is speaking, also runs server-side VAD to detect user speech
   * for barge-in (interrupting the AI's playback).
   */
  onAudio(base64Audio: string): void {
    // If a run is in-flight, new audio will cancel it via runId increment
    // (the next finalized callback will get a new runId, causing the stale one to discard itself)
    if (this.asrBridge.isPending) {
      console.log(`[session-pipeline] New audio during pending run ${this.currentRunId} — will merge and re-submit`);
    }

    // Always forward audio to ASR for normal processing
    this.asrBridge.sendAudio(base64Audio);

    // When TTS is speaking, run server-side VAD to detect barge-in
    if (this.ttsBridge.speaking) {
      try {
        const rms = rmsFromBase64(base64Audio);
        const now = Date.now();
        if (detectSpeechStart(rms, this.vadState, this.vadConfig, now)) {
          console.log(
            `[session-pipeline] VAD speech detected (rms: ${rms.toFixed(4)}) — triggering barge-in`,
          );
          // Reset VAD state after triggering so we don't fire repeatedly
          this.vadState = createVADState();
          this.onBargeIn("user_speaking");
        }
      } catch (err) {
        // Audio decode failure — ignore, not critical for VAD
        console.warn("[session-pipeline] VAD audio decode failed:", err);
      }
    }
  }

  /**
   * Handle barge-in signal from client or server-side VAD
   * Interrupts TTS playback based on progress ratio
   */
  onBargeIn(reason: "user_speaking" | "manual_stop" = "user_speaking"): "immediate" | "wait" | "finish" {
    if (this.ttsBridge.speaking) {
      const strategy = this.ttsBridge.interrupt();
      console.log(`[session-pipeline] Barge-in (${reason}): ${strategy} (${(this.ttsBridge.progressRatio * 100).toFixed(0)}% spoken)`);
      return strategy;
    }
    return "immediate";
  }

  /**
   * Speak text via TTS
   */
  async speak(text: string): Promise<PlaybackResult> {
    return this.ttsBridge.speak(text);
  }

  /**
   * Update the teaching agenda (called when strategist updates Redis)
   */
  updateAgenda(agenda: AgendaSnapshot): void {
    this.graphRunner.updateAgenda(agenda);
  }

  /**
   * Update session metadata
   */
  updateSessionMeta(updates: Partial<SessionMeta>): void {
    this.graphRunner.updateSessionMeta(updates);
  }

  /**
   * Get current round number
   */
  get currentRound(): number {
    return this.graphRunner.currentRound;
  }

  /**
   * Get the recommended topic for this session (null if recommendation failed)
   */
  get currentTopic(): RecommendedTopic | null {
    return this.recommendedTopic;
  }

  /**
   * Map scenario code to numeric ID for the topic recommender
   */
  private getScenarioId(): number {
    const map: Record<string, number> = {
      "ielts-part2": 1,
      "toefl-independent": 2,
      "daily-english": 3,
      "travel": 4,
      "business": 5,
      "interview": 6,
    };
    return map[this.graphRunner.sessionMeta?.scenarioId || ""] || 3; // default to daily-english (id=3)
  }

  /**
   * Initialize topic recommendation (async, runs in background)
   */
  private async initTopic(): Promise<void> {
    try {
      const scenarioId = this.getScenarioId();
      if (scenarioId > 0) {
        this.recommendedTopic = await recommendTopic(this.userId, scenarioId);
        console.log(`[session-pipeline] Recommended topic: id=${this.recommendedTopic.id} title="${this.recommendedTopic.title}" reason="${this.recommendedTopic.reason}"`);
      }
    } catch (err) {
      console.warn("[session-pipeline] Topic recommendation failed, using default opening:", err);
      this.recommendedTopic = null;
    }
  }

  /**
   * Destroy the session pipeline — cleanup all resources
   */
  async destroy(): Promise<void> {
    await this.asrBridge.stop();

    // L3: Consolidate session errors into knowledge graph (fire-and-forget)
    if (this.sessionErrorSummary.length > 0) {
      consolidateSessionKG(this.userId, this.sessionErrorSummary).catch((err) =>
        console.error("[session-pipeline] L3 KG consolidation failed:", err),
      );
    }

    console.log(`[session-pipeline] Destroyed for session ${this.sessionId}`);
  }

  /**
   * Get session ID
   */
  get id(): number {
    return this.sessionId;
  }

  /**
   * Check if ASR is running
   */
  get isAsrRunning(): boolean {
    return this.asrBridge.running;
  }

  /**
   * Check if TTS is speaking
   */
  get isSpeaking(): boolean {
    return this.ttsBridge.speaking;
  }
}
