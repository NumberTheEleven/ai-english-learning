/**
 * Main Line StateGraph — LangGraph orchestration
 *
 * Pipeline flow:
 *   START → [textEvaluator ∥ pronunciationEvaluator ∥ sceneEvaluator] → responseAgent → END
 *                                                                          │
 *                                                               (async) safetyGuard
 */

import { StateGraph, END } from "@langchain/langgraph";
import { MainLineAnnotation, MainLineState, NodeTrace } from "./state.js";
import { textEvaluatorNode } from "./nodes/text-evaluator.node.js";
import { pronunciationEvaluatorNode } from "./nodes/pronunciation-evaluator.node.js";
import { sceneEvaluatorNode } from "./nodes/scene-evaluator.node.js";
import { responseAgentNode } from "./nodes/response-agent.node.js";
import { withTrace } from "./trace-helper.js";

// ============================================================================
// Traced node wrappers
// ============================================================================

const tracedTextEvaluator = withTrace(
  "text-evaluator",
  ["transcriptText", "roundIndex", "sessionMeta"],
  ["textEvaluation", "pipelineError"],
  textEvaluatorNode,
);

const tracedPronunciationEvaluator = withTrace(
  "pronunciation-evaluator",
  ["transcriptText", "roundIndex", "audioBuffer"],
  ["pronunciationEvaluation", "pipelineError"],
  pronunciationEvaluatorNode,
);

const tracedSceneEvaluator = withTrace(
  "scene-evaluator",
  ["transcriptText", "sessionMeta", "conversationHistory"],
  ["sceneEvaluation", "pipelineError"],
  sceneEvaluatorNode,
);

const tracedResponseAgent = withTrace(
  "response-agent",
  ["textEvaluation", "pronunciationEvaluation", "sceneEvaluation", "fluencyMetrics",
   "agenda", "conversationHistory", "sessionMeta", "roundIndex", "enrichedTranscript", "transcriptText"],
  ["teachingStrategy", "aiResponse", "corrections", "conversationHistory", "pipelineError"],
  responseAgentNode,
);

// ============================================================================
// Node wrappers (handle parallel execution via Promise.all)
// ============================================================================

/**
 * Parallel evaluators: run text + pronunciation + scene evaluation simultaneously
 * Returns merged state update from all evaluators (including all traces)
 */
async function parallelEvaluators(state: MainLineState) {
  const [textResult, pronunciationResult, sceneResult] = await Promise.all([
    tracedTextEvaluator(state),
    tracedPronunciationEvaluator(state),
    tracedSceneEvaluator(state),
  ]);

  // Merge traces from all evaluators
  const textTraces = (textResult as any).trace || [];
  const pronTraces = (pronunciationResult as any).trace || [];
  const sceneTraces = (sceneResult as any).trace || [];

  return {
    ...textResult,
    ...pronunciationResult,
    ...sceneResult,
    pipelineError: null,
    trace: [...textTraces, ...pronTraces, ...sceneTraces],
  };
}

// ============================================================================
// Graph definition
// ============================================================================

const graphBuilder = new StateGraph(MainLineAnnotation)
  .addNode("evaluators", parallelEvaluators)
  .addNode("responseAgent", tracedResponseAgent)
  .addEdge("__start__", "evaluators")
  .addEdge("evaluators", "responseAgent")
  .addEdge("responseAgent", END);

/**
 * Compiled main line graph (no checkpointer — added at runtime)
 */
export const mainLineGraph = graphBuilder.compile();

/**
 * Create a compiled graph with checkpointer
 */
export function createMainLineGraph(checkpointer?: any) {
  return graphBuilder.compile(checkpointer ? { checkpointer } : undefined);
}

/**
 * Graph node names (for debugging/logging)
 */
export const GRAPH_NODES = [
  "evaluators",
  "responseAgent",
] as const;

export type GraphNodeName = (typeof GRAPH_NODES)[number];
