import type { LLMMessage } from "../../../src/lib/adapters/types";

const SCENARIO_ARCS: Record<string, string> = {
  ielts: [
    "IELTS session arc: starts with warm-up (Part 1 personal questions),",
    "progresses to a cue-card monologue (Part 2), then abstract discussion (Part 3).",
    "Difficulty should escalate: Part 1 is familiar topics, Part 3 requires justification and speculation.",
  ].join("\n"),

  toefl: [
    "TOEFL session arc: starts with an independent speaking task (personal opinion),",
    "progresses to integrated tasks (read-then-speak, listen-then-speak).",
    "Later turns require synthesis of information and structured argumentation.",
  ].join("\n"),

  business: [
    "Business English session arc: starts with small talk and introductions,",
    "progresses to a meeting discussion, then a negotiation or presentation.",
    "Register shifts from semi-formal to formal as the session advances.",
  ].join("\n"),

  daily: [
    "Daily conversation session arc: starts with greetings and casual chat,",
    "progresses to a specific topic (e.g., planning a trip, cooking together),",
    "ends with wrap-up and future plans. Informal throughout.",
  ].join("\n"),

  interview: [
    "Interview session arc: starts with self-introduction and ice-breaker,",
    "progresses through behavioral and competency questions,",
    "ends with candidate questions and closing. Formal register throughout.",
  ].join("\n"),
};

const CEFR_SESSION_CONSTRAINTS: Record<string, string> = {
  A1: "Session vocabulary limited to 100-300 words. Each turn is 1-2 simple sentences. Grammar focus: present tense, basic articles, simple plurals. Expected profile: ~5-10 known vocab words, 1-2 grammar weakness types.",
  A2: "Session vocabulary 300-600 words. Each turn is 2-3 sentences with simple connectors. Grammar focus: past tense, basic future, simple prepositions. Expected profile: ~10-20 known vocab words, 2-3 grammar weakness types.",
  B1: "Session vocabulary 600-1200 words. Each turn is 3-5 sentences with subordinate clauses. Grammar focus: present perfect, conditionals, relative clauses. Expected profile: ~15-30 known vocab words, 2-4 grammar weakness types.",
  B2: "Session vocabulary 1200-2500 words. Each turn is 4-6 sentences with complex structures. Grammar focus: passive voice, reported speech, modal perfects. Expected profile: ~20-40 known vocab words, 3-5 grammar weakness types.",
  C1: "Session vocabulary 2500+ words. Each turn is 5-8 sentences with sophisticated discourse markers. Grammar focus: inversion, subjunctive, cleft sentences. Expected profile: ~30-50 known vocab words, 2-4 subtle grammar weakness types.",
};

export function buildSessionLevelPrompt(params: {
  scenario: string;
  cefr: string;
  turnCount: number;
  count: number;
}): LLMMessage[] {
  const { scenario, cefr, turnCount, count } = params;

  const scenarioArc = SCENARIO_ARCS[scenario] ?? `Session for scenario "${scenario}" with natural progression.`;
  const cefrSession = CEFR_SESSION_CONSTRAINTS[cefr] ?? `CEFR level ${cefr} session constraints.`;

  const systemContent = [
    "You are a test case generator for an AI English learning tutor application.",
    "You generate multi-turn session test cases that simulate a complete learning conversation.",
    "",
    "## Scenario Conversation Arc",
    scenarioArc,
    "",
    "## CEFR Level Session Constraints",
    cefrSession,
    "",
    "## Session-Level Test Case Requirements",
    `Each session must contain exactly ${turnCount} turns.`,
    "The conversation must follow a natural arc:",
    "  - Opening: greetings, context-setting, simple exchanges",
    "  - Middle: topic development, increasing complexity, error patterns emerging",
    "  - Closing: summary, feedback, wrap-up",
    "",
    "Each turn within the session is a TurnCase with the same schema as turn-level tests.",
    "Additionally, the session must specify expected_profile_updates:",
    "  - known_vocab: list of vocabulary words the learner is expected to know after the session",
    "  - weakGrammar: list of grammar weakness patterns with occurrence counts",
    "",
    "## Output Requirements",
    `Generate exactly ${count} session test case(s) as a valid JSON array.`,
    "Each element must conform to this SessionCase schema:",
    "{",
    '  "case_id": string,               // unique ID, format: session-{scenario}-{cefr}-{index}',
    '  "version": "1.0.0",',
    `  "scenario": "${scenario}",`,
    `  "cefr": "${cefr}",`,
    '  "turns": [                       // array of TurnCase objects',
    "    {",
    '      "case_id": string,           // format: session-{scenario}-{cefr}-{sessionIndex}-turn-{turnIndex}',
    '      "version": "1.0.0",',
    `      "scenario": "${scenario}",`,
    `      "cefr": "${cefr}",`,
    '      "user_input": string,',
    '      "conversation_history": [{ "role": "user" | "assistant", "text": string }],',
    '      "expected_response_criteria": [',
    '        { "dimension": "correctness" | "teaching_quality" | "robustness" | "consistency", "description": string, "min_score": number }',
    "      ],",
    '      "expected_grammar_errors": [{ "type": string, "original": string }],',
    '      "expected_guard_result": "pass" | "fail",',
    '      "generated_at": "",',
    '      "generation_params": {}',
    "    }",
    "  ],",
    '  "expected_profile_updates": {',
    '    "known_vocab": ["word1", "word2"],',
    '    "weakGrammar": [{ "type": "tense_error", "count": 3 }]',
    "  },",
    '  "session_level_criteria": [',
    "    {",
    '      "dimension": "correctness" | "teaching_quality" | "robustness" | "consistency",',
    '      "description": string,',
    '      "min_score": number',
    "    }",
    "  ]",
    "}",
    "",
    "IMPORTANT:",
    "- Output ONLY the JSON array. No markdown fences, no explanation, no extra text.",
    "- Every case_id must be unique (both session-level and turn-level IDs).",
    "- The conversation_history in each turn must include ALL prior turns (cumulative).",
    "- expected_profile_updates must reflect realistic learning outcomes for the session.",
    "- session_level_criteria should evaluate the overall session quality.",
    "- Include at least 2 session-level criteria covering teaching_quality and correctness.",
  ]
    .filter(Boolean)
    .join("\n");

  const userContent = [
    `Generate ${count} session-level test case(s) for the "${scenario}" scenario at CEFR level ${cefr}.`,
    `Each session must have exactly ${turnCount} turns with a natural conversation arc.`,
  ].join("\n");

  return [
    { type: "system", content: systemContent },
    { type: "user", content: userContent },
  ];
}
