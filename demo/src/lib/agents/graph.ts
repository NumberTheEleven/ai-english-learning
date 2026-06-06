import { StateGraph, END, MemorySaver } from "@langchain/langgraph";
import { LearnerState } from "./state";
import { orchestratorNode } from "./nodes/orchestrator.node";
import { conversationAgentNode } from "./nodes/conversation-agent.node";
import { guardAgentNode } from "./nodes/guard-agent.node";
import { pronunciationEvaluatorNode } from "./nodes/pronunciation-evaluator.node";
import { grammarEvaluatorNode } from "./nodes/grammar-evaluator.node";
import { learnerProfilingNode } from "./nodes/learner-profiling.node";
import { sendResponseNode } from "./nodes/send-response.node";
import { withTrace } from "../../../benchmarks/trace/trace-middleware";

// ─── Routing functions ───────────────────────────────────────────────────

function routeByMode(state: {
  transcriptText: string;
  isFinalTranscript: boolean;
  sessionComplete: boolean;
  currentMode: string;
}): string {
  if (state.sessionComplete) {
    return "learner_profiling";
  }

  const text = state.transcriptText?.trim() ?? "";

  // Empty or interim transcript → skip conversation
  if (!text || !state.isFinalTranscript) {
    return "send_response";
  }

  if (state.currentMode === "free_talk") {
    return "conversation_agent";
  }

  // Default: go to conversation agent
  return "conversation_agent";
}

function routeAfterGuard(state: {
  guardPassed: boolean;
  guardRetryCount: number;
}): string {
  if (state.guardPassed) {
    return "send_response";
  }

  // Retry up to 2 times if guard failed
  if (state.guardRetryCount < 2) {
    return "conversation_agent";
  }

  // Abort after 2 failed retries
  return "send_response";
}

// ─── Graph builder ───────────────────────────────────────────────────────

let graphInstance: ReturnType<typeof buildGraph> | null = null;

export function buildGraph() {
  const workflow = new StateGraph(LearnerState)
    // Add nodes (wrapped with trace middleware for BDD benchmarking)
    .addNode("orchestrator", withTrace("orchestrator", orchestratorNode))
    .addNode("conversation_agent", withTrace("conversation_agent", conversationAgentNode))
    .addNode("guard_agent", withTrace("guard_agent", guardAgentNode))
    .addNode("pronunciation_evaluator", withTrace("pronunciation_evaluator", pronunciationEvaluatorNode))
    .addNode("grammar_evaluator", withTrace("grammar_evaluator", grammarEvaluatorNode))
    .addNode("learner_profiling", withTrace("learner_profiling", learnerProfilingNode))
    .addNode("send_response", withTrace("send_response", sendResponseNode))

    // Entry point
    .addEdge("__start__", "orchestrator")

    // Orchestrator routes based on mode/state
    .addConditionalEdges("orchestrator", routeByMode, [
      "conversation_agent",
      "learner_profiling",
      "send_response",
    ])

    // Conversation agent → guard
    .addEdge("conversation_agent", "guard_agent")

    // Guard → send_response or retry
    .addConditionalEdges("guard_agent", routeAfterGuard, [
      "send_response",
      "conversation_agent",
    ])

    // Send response → evaluators (sequential for now, async Send not supported yet)
    .addEdge("send_response", "pronunciation_evaluator")
    .addEdge("pronunciation_evaluator", "grammar_evaluator")
    .addEdge("grammar_evaluator", END)

    // Profiling → END
    .addEdge("learner_profiling", END);

  return workflow.compile({
    checkpointer: new MemorySaver(),
  });
}

export function getGraph() {
  if (!graphInstance) {
    graphInstance = buildGraph();
  }
  return graphInstance;
}
