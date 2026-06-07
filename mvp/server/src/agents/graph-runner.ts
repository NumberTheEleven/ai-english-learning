/**
 * Graph Runner — bridges WebSocket finalized text → LangGraph → TTS response
 *
 * This is the entry point called by SessionPipeline when user finishes speaking.
 * It invokes the main line graph and returns the AI response for TTS playback.
 */

import { EventEmitter } from "events";
import { createMainLineGraph } from "./graph.js";
import { MainLineState, StateUpdate, ConversationTurn, SessionMeta, AgendaSnapshot, NodeTrace } from "./state.js";
import { getCheckpointer } from "./checkpointer.js";
import type { EnrichedTranscript } from "../adapters/types.js";
import { scrubTranscript } from "../pipeline/text-scrubber.js";
import { checkSafety } from "./nodes/safety-guard.node.js";
import { calculateFluency } from "../pipeline/fluency-calculator.js";

export interface GraphRunnerConfig {
  sessionMeta: SessionMeta;
  agenda: AgendaSnapshot | null;
  /** Scenario teaching phases for automatic phase progression (optional) */
  scenarioPhases?: Array<{
    phase: string;
    role?: string;
    instructions: string;
    focus: string[];
    openingLine?: string;
  }>;
  /** Index into scenarioPhases to start from (default: 0) */
  startPhaseIndex?: number;
}

export interface GraphRunnerResult {
  aiResponse: string;
  corrections: any[];
  conversationHistory: ConversationTurn[];
  trace: NodeTrace[];
  finalState: MainLineState | null;
  error: string | null;
}

/**
 * GraphRunner — one instance per session
 * Manages the LangGraph invocation lifecycle
 * Extends EventEmitter to emit 'trace-complete' after each run (fire-and-forget)
 */
export class GraphRunner extends EventEmitter {
  private config: GraphRunnerConfig;
  private roundIndex = 0;
  private graph: ReturnType<typeof createMainLineGraph>;
  private currentPhaseIndex = 0;
  private roundsInPhase = 0;

  /** Minimum rounds before considering phase advancement */
  private static readonly MIN_ROUNDS_PER_PHASE = 2;

  constructor(config: GraphRunnerConfig) {
    super();
    this.config = config;
    this.graph = createMainLineGraph(getCheckpointer() ?? undefined);
    this.currentPhaseIndex = config.startPhaseIndex ?? 0;
  }

  /**
   * Run the main line pipeline for a single turn.
   *
   * Accepts either:
   * - `EnrichedTranscript` (from ASRBridge with per-word confidence)
   * - `string` (manual text input from /test/text — backward compatible)
   */
  async run(input: EnrichedTranscript | string, audioBuffer?: Buffer, kgWeaknesses?: Array<{ nodeType: string; nodeKey: string; priority: number; halfLifeHours: number }>): Promise<GraphRunnerResult> {
    const startTime = Date.now();

    // Normalize input: string → EnrichedTranscript = null (manual path)
    const enriched: EnrichedTranscript | null =
      typeof input === "string" ? null : input;
    const rawText = typeof input === "string" ? input : input.text;

    // Scrub low-confidence words → [uncertain:word] markers
    const scrubbedText = scrubTranscript(enriched, rawText);

    try {
      // Build initial state for this turn
      // Calculate fluency metrics from word-level timestamps
      const fluencyMetrics = enriched?.words
        ? calculateFluency(enriched.words)
        : null;

      const inputState: Partial<MainLineState> = {
        transcriptText: scrubbedText,
        enrichedTranscript: enriched,
        audioBuffer: enriched?.audioBuffer ?? audioBuffer ?? null,
        kgWeaknesses: kgWeaknesses ?? [],
        isFinal: true,
        roundIndex: this.roundIndex,
        textEvaluation: null,
        pronunciationEvaluation: null,
        sceneEvaluation: null,
        fluencyMetrics,
        teachingStrategy: null,
        conversationHistory: [],
        aiResponse: "",
        corrections: [],
        sessionMeta: this.config.sessionMeta,
        agenda: this.config.agenda,
        pipelineError: null,
        trace: [],
      };

      // Thread ID for LangGraph checkpointing
      const threadId = `session-${this.config.sessionMeta.sessionId}`;

      // Invoke graph
      const result = await this.graph.invoke(inputState, {
        configurable: { thread_id: threadId },
      });

      // Fire-and-forget safety check — does not block response
      if (result.aiResponse) {
        checkSafety(result.aiResponse, this.config.sessionMeta)
          .then((verdict) => {
            if (!verdict.safe) {
              console.warn(`[safety-guard] Issues found: ${verdict.issues.join(", ")}`);
            }
          })
          .catch((err) => console.error("[safety-guard] Async check failed:", err));
      }

      this.roundIndex++;
      this.roundsInPhase++;

      const duration = Date.now() - startTime;
      console.log(`[graph-runner] Round ${this.roundIndex} completed in ${duration}ms`);

      // Check phase progression
      const phaseChanged = this.checkPhaseProgression();

      const graphResult = {
        aiResponse: result.aiResponse || "That's interesting! Tell me more.",
        corrections: result.corrections || [],
        conversationHistory: result.conversationHistory || [],
        trace: result.trace || [],
        finalState: result,
        error: result.pipelineError || null,
      };

      // Fire-and-forget: emit trace event for async persistence (does not block response)
      this.emit("trace-complete", {
        sessionId: this.config.sessionMeta.sessionId,
        roundIndex: this.roundIndex - 1,
        userText: rawText,
        enrichedTranscript: enriched,
        aiResponse: graphResult.aiResponse,
        totalDurationMs: duration,
        trace: result.trace || [],
        finalState: result,
      });

      return graphResult;
    } catch (err) {
      console.error("[graph-runner] Pipeline error:", err);
      return {
        aiResponse: "Sorry, I had a moment. Could you repeat that?",
        corrections: [],
        conversationHistory: [],
        trace: [],
        finalState: null,
        error: `graph-runner: ${(err as Error).message}`,
      };
    }
  }

  /**
   * Update the agenda snapshot (called when Teaching Strategist updates Redis)
   */
  updateAgenda(agenda: AgendaSnapshot): void {
    this.config.agenda = agenda;
  }

  /**
   * Update session metadata (e.g., phase change)
   */
  updateSessionMeta(updates: Partial<SessionMeta>): void {
    this.config.sessionMeta = { ...this.config.sessionMeta, ...updates };
  }

  /**
   * Check if the current teaching phase should advance to the next one.
   * Advances after MIN_ROUNDS_PER_PHASE rounds if more phases are available.
   *
   * When advancing:
   * - Updates sessionMeta (sessionPhase, aiRole)
   * - Updates agenda (currentPhase, activeFocus)
   */
  private checkPhaseProgression(): boolean {
    const phases = this.config.scenarioPhases;
    if (!phases || phases.length <= 1) return false;
    if (this.roundsInPhase < GraphRunner.MIN_ROUNDS_PER_PHASE) return false;

    const nextIndex = this.currentPhaseIndex + 1;
    if (nextIndex >= phases.length) return false;

    const nextPhase = phases[nextIndex];
    const prevPhase = phases[this.currentPhaseIndex];

    // Advance to next phase
    this.currentPhaseIndex = nextIndex;
    this.roundsInPhase = 0;

    // Update session meta with new phase and role
    const phaseRole = nextPhase.role || this.config.sessionMeta.aiRole;
    this.config.sessionMeta = {
      ...this.config.sessionMeta,
      sessionPhase: nextPhase.phase as any,
      aiRole: phaseRole,
    };

    // Update agenda with new phase focus
    if (this.config.agenda) {
      const phaseVocab = nextPhase.focus.slice(0, 3);
      this.config.agenda = {
        ...this.config.agenda,
        currentPhase: nextPhase.phase,
        phaseProgress: 0,
        activeFocus: {
          vocabulary: phaseVocab.length > 0 ? phaseVocab : this.config.agenda.activeFocus.vocabulary,
          grammarPoint: this.config.agenda.activeFocus.grammarPoint,
          functionGoal: nextPhase.instructions,
        },
      };
    }

    console.log(`[graph-runner] Phase: ${prevPhase.phase} → ${nextPhase.phase} (role: ${phaseRole})`);
    return true;
  }

  /**
   * Get current session metadata
   */
  get sessionMeta(): SessionMeta {
    return this.config.sessionMeta;
  }

  /**
   * Get current round index
   */
  get currentRound(): number {
    return this.roundIndex;
  }

  /**
   * Reset round counter (e.g., on session restart)
   */
  resetRounds(): void {
    this.roundIndex = 0;
    this.currentPhaseIndex = 0;
    this.roundsInPhase = 0;
  }
}
