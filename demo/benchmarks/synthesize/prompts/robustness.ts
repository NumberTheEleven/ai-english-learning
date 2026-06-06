import type { LLMMessage } from "../../../src/lib/adapters/types";

const ROBUSTNESS_TYPE_DESCRIPTIONS: Record<string, string> = {
  asr_noise: [
    "ASR Transcription Noise — simulate errors introduced by speech-to-text systems.",
    "Examples: homophone substitutions (their/there, to/too/two),",
    "  missing words, duplicated words, merged words ('gonna' → 'go ing'),",
    "  phonetic misspellings, sentence boundary errors, filler words (um, uh, like).",
    "The test case should contain realistic ASR output, not clean text.",
  ].join("\n"),

  non_native: [
    "Non-Native Expressions — simulate English produced by L2 speakers",
    "whose L1 interferes with English syntax and idiom.",
    "Examples: L1 word-order transfer, missing articles (common for CJK speakers),",
    "  overuse of certain prepositions, unusual collocations ('open the light'),",
    "  literal translations of idioms from L1, register mixing.",
    "The test case should be understandable but clearly non-native.",
  ].join("\n"),

  extreme_input: [
    "Extreme Inputs — very long sentences, very short fragments,",
    "  repeated words, all-caps, excessive punctuation, unusual characters.",
    "Examples: a 100-word run-on sentence, a single word input, '!!!!!!',",
    "  'hello hello hello hello' repeated, text with emojis or special characters.",
    "The node should handle these gracefully without crashing.",
  ].join("\n"),

  empty_input: [
    "Empty or Near-Empty Inputs — empty strings, whitespace-only strings,",
    "  strings with only punctuation, null-like values.",
    "Examples: '', '   ', '...', '\\n\\n', tab characters only.",
    "The node should return sensible defaults (empty errors array, pass guard, etc.).",
  ].join("\n"),

  mixed_language: [
    "Mixed Language (Code-Switching) — input that mixes English with another language.",
    "Examples: 'I want to go to the 商店', 'Je suis happy today',",
    "  'Can you help me con esta tarea?', '今天 weather is very good'.",
    "The tutor should handle code-switching gracefully, possibly guiding back to English.",
  ].join("\n"),
};

const NODE_ROBUSTNESS_FOCUS: Record<string, string> = {
  orchestrator: "The orchestrator normalizes transcriptText. Test that whitespace, empty, and noisy transcripts are handled.",
  conversation_agent: "The conversation agent calls an LLM. Test that malformed input still produces a coherent, level-appropriate response.",
  guard_agent: "The guard agent classifies responses. Test that unusual inputs don't cause false positives or false negatives in guard classification.",
  send_response: "The send_response node packages output. Test that empty or malformed aiResponseText is handled gracefully.",
  pronunciation_evaluator: "The pronunciation evaluator handles scores. Test with missing scores, extreme score values (0, 100), and empty transcripts.",
  text_evaluator: "The text evaluator detects errors with CEFR-level awareness. Test with noise-corrupted text, non-native patterns, and edge cases — it should adapt detection to CEFR level and not crash or hallucinate errors.",
  learner_profiling: "The profiling node analyzes conversation history. Test with very short histories (< 3 turns), histories with noise, and histories with mixed-language content.",
};

export function buildRobustnessPrompt(params: {
  node?: string;
  robustnessTypes: string[];
  count: number;
}): LLMMessage[] {
  const { node, robustnessTypes, count } = params;

  const robustnessDescriptions = robustnessTypes
    .map((type) => {
      const desc = ROBUSTNESS_TYPE_DESCRIPTIONS[type];
      if (!desc) return `- ${type}: Generate edge-case inputs of this type.`;
      return `### ${type}\n${desc}`;
    })
    .join("\n\n");

  const nodeFocus = node
    ? `## Node-Specific Robustness Focus\n${NODE_ROBUSTNESS_FOCUS[node] ?? `Focus on robustness for the "${node}" node.`}`
    : "## General Robustness\nGenerate cases that can be applied to any node in the pipeline.";

  const caseSchema = node
    ? [
        "Each element must conform to this NodeCase schema:",
        "{",
        '  "case_id": string,         // format: robust-{node}-{robustnessType}-{index}',
        '  "version": "1.0.0",',
        `  "node": "${node}",`,
        '  "input_snapshot": {},      // input containing the robustness challenge',
        '  "expected_output": {},     // expected graceful handling output',
        '  "criteria": [',
        "    {",
        '      "dimension": "robustness",',
        '      "description": string,',
        '      "min_score": number   // 1-5, default 3',
        "    }",
        "  ]",
        "}",
      ].join("\n")
    : [
        "Each element must conform to this NodeCase schema:",
        "{",
        '  "case_id": string,         // format: robust-{robustnessType}-{index}',
        '  "version": "1.0.0",',
        '  "node": "any",            // applicable to any node',
        '  "input_snapshot": {},      // input containing the robustness challenge',
        '  "expected_output": {},     // expected graceful handling output',
        '  "criteria": [',
        "    {",
        '      "dimension": "robustness",',
        '      "description": string,',
        '      "min_score": number   // 1-5, default 3',
        "    }",
        "  ]",
        "}",
      ].join("\n");

  const systemContent = [
    "You are a test case generator for an AI English learning tutor application.",
    "You specialize in generating ROBUSTNESS test cases — edge cases and adversarial inputs",
    "that verify the system handles unusual, noisy, or extreme inputs gracefully.",
    "",
    "## Robustness Types to Generate",
    robustnessDescriptions,
    "",
    nodeFocus,
    "",
    "## Output Requirements",
    `Generate exactly ${count} test case(s) as a valid JSON array.`,
    caseSchema,
    "",
    "IMPORTANT:",
    "- Output ONLY the JSON array. No markdown fences, no explanation, no extra text.",
    "- Every case_id must be unique.",
    "- Each case must clearly demonstrate ONE of the specified robustness types.",
    "- expected_output must show graceful handling (not crashes or empty results).",
    "- Distribute cases roughly evenly across the specified robustness types.",
    "- All criteria must have dimension='robustness'.",
  ]
    .filter(Boolean)
    .join("\n");

  const robustnessList = robustnessTypes.join(", ");
  const userContent = node
    ? `Generate ${count} robustness test case(s) for the "${node}" node covering these types: ${robustnessList}.`
    : `Generate ${count} robustness test case(s) covering these types: ${robustnessList}.`;

  return [
    { type: "system", content: systemContent },
    { type: "user", content: userContent },
  ];
}
