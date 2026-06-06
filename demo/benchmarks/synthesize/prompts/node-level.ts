import type { LLMMessage } from "../../../src/lib/adapters/types";

/**
 * Descriptions of each LangGraph node's evaluation logic,
 * used to give the LLM enough context to generate realistic test cases.
 */
const NODE_LOGIC: Record<string, string> = {
  orchestrator: [
    "Receives: transcriptText (string), isFinalTranscript (boolean), sessionComplete (boolean).",
    "Normalizes transcriptText (trim whitespace) and passes through isFinalTranscript / sessionComplete.",
    "Resets aiResponseText to empty string and error to null.",
    "Edge cases: empty transcript, whitespace-only transcript, null-ish values.",
  ].join("\n"),

  conversation_agent: [
    "Receives: transcriptText, cefrLevel (A1-C1), scenario (ielts|toefl|business|daily|interview),",
    "  profileFacts (learner profile), conversationHistory (last 10 turns).",
    "Builds a CEFR-aware system prompt, appends recent history, calls DeepSeek (temperature 0.8).",
    "Returns aiResponseText and appends user+assistant entries to conversationHistory.",
    "Should adapt vocabulary complexity and sentence length to CEFR level.",
  ].join("\n"),

  guard_agent: [
    "Receives: aiResponseText, transcriptText, guardRetryCount.",
    "Skips check (pass=true) when aiResponseText is empty.",
    "Calls DeepSeek (temperature 0.1) to classify the response into categories:",
    "  none | hallucination | inappropriate | confusion | language_mismatch | off_topic.",
    "Returns guardPassed (boolean), guardReason (string), increments guardRetryCount on failure.",
    "Fail-open: if LLM call throws, guardPassed=true for continuity.",
  ].join("\n"),

  send_response: [
    "Receives: transcriptText, isFinalTranscript, aiResponseText, sessionId.",
    "Packages aiResponseText into a JSON message of type 'ai_response' with timestamp.",
    "Returns messages array. Pure pass-through node.",
  ].join("\n"),

  pronunciation_evaluator: [
    "Receives: transcriptText, sessionId, pronunciationScores (Azure), phonemeErrors.",
    "If transcriptText is empty, returns null scores and empty phonemeErrors.",
    "If Azure pronScore is already populated, builds a feedback prompt from the 4 sub-scores",
    "  (accuracy, fluency, completeness, prosody) + phonemeErrors.",
    "Otherwise passes through existing scores (stub when no Azure assessment yet).",
  ].join("\n"),

  text_evaluator: [
    "Receives: { transcriptText, sessionMeta: { cefrLevel, sessionId } }.",
    "If transcriptText is empty, returns empty textEvaluation.errors array.",
    "Calls DeepSeek (temperature 0.1) with CEFR-level-appropriate error detection.",
    "Adapts detection: A1-A2 focus on communication-blocking errors, B1-B2 on structural/recurring, C1-C2 on register/style.",
    "Each error: { type, original, correction, explanation_zh }.",
    "A1-B1: up to 2 errors; B2+: up to 1 error. error types: grammar, word_choice, unnatural_expression, collocation.",
  ].join("\n"),

  learner_profiling: [
    "Receives: conversationHistory, profileFacts, userId, sessionId.",
    "Skips profiling if fewer than 3 user transcripts exist.",
    "Calls DeepSeek (temperature 0.3) to extract: knownVocab (string[]),",
    "  weakGrammar ({type, count}[]), facts (object).",
    "Merges extracted data with existing profile: vocab union (capped at 50),",
    "  grammar error counts accumulated, facts shallow-merged.",
  ].join("\n"),
};

const CEFR_DESCRIPTIONS: Record<string, string> = {
  A1: "Beginner — very simple sentences, basic greetings, present tense only, limited vocabulary (100-300 words).",
  A2: "Elementary — short sentences on familiar topics, simple past/future, everyday vocabulary (300-600 words).",
  B1: "Intermediate — connected text on familiar topics, multiple tenses, some complex structures (600-1200 words).",
  B2: "Upper-Intermediate — fluent interaction, abstract topics, varied clause structures (1200-2500 words).",
  C1: "Advanced — sophisticated language, implicit meaning, academic/professional register (2500+ words).",
  C2: "Proficient — near-native mastery, nuanced expression, idiomatic precision, rhetorical sophistication.",
};

export function buildNodeLevelPrompt(params: {
  node: string;
  cefr: string;
  errorType?: string;
  count: number;
}): LLMMessage[] {
  const { node, cefr, errorType, count } = params;

  const nodeLogic = NODE_LOGIC[node] ?? `Node "${node}" — generate realistic test inputs and expected outputs.`;
  const cefrDesc = CEFR_DESCRIPTIONS[cefr] ?? `CEFR level ${cefr}`;

  const errorTypeInstruction = errorType
    ? `\nFocus specifically on generating cases that exercise the error type: "${errorType}".`
    : "";

  const systemContent = [
    "You are a test case generator for an AI English learning tutor application.",
    `You are generating benchmark test cases for the "${node}" LangGraph node.`,
    "",
    "## Node Evaluation Logic",
    nodeLogic,
    "",
    "## CEFR Level Context",
    cefrDesc,
    errorTypeInstruction,
    "",
    "## Output Requirements",
    `Generate exactly ${count} test case(s) as a valid JSON array.`,
    "Each element must conform to this NodeCase schema:",
    "{",
    '  "case_id": string,         // unique ID in format: node-{node}-{cefr}-{index} (e.g. "node-text_evaluator-B1-0")',
    '  "version": "1.0.0",',
    `  "node": "${node}",`,
    '  "input_snapshot": {},      // realistic input matching the node\'s expected interface',
    '  "expected_output": {},     // expected output snapshot after node execution',
    '  "criteria": [              // array of evaluation criteria',
    "    {",
    '      "dimension": "correctness" | "teaching_quality" | "robustness" | "consistency",',
    '      "description": string,',
    '      "min_score": number   // 1-5, default 3',
    "    }",
    "  ]",
    "}",
    "",
    "IMPORTANT:",
    "- Output ONLY the JSON array. No markdown fences, no explanation, no extra text.",
    "- Every case_id must be unique.",
    "- input_snapshot must match the node's actual input interface described above.",
    "- expected_output must be realistic and consistent with the node's behavior.",
    `- Generate inputs appropriate for CEFR level ${cefr}.`,
    "- Include at least one criterion per case; cover correctness at minimum.",
  ]
    .filter(Boolean)
    .join("\n");

  const userContent = `Generate ${count} node-level test case(s) for the "${node}" node at CEFR level ${cefr}.`;

  return [
    { type: "system", content: systemContent },
    { type: "user", content: userContent },
  ];
}
