import type { LLMMessage } from "../../../src/lib/adapters/types";

const SCENARIO_CONTEXTS: Record<string, string> = {
  ielts: [
    "IELTS Speaking test preparation scenario.",
    "Topics: education, environment, technology, society, culture, personal experience.",
    "Expect Part 1 (personal questions), Part 2 (cue card monologue), Part 3 (abstract discussion).",
    "Evaluator focuses on fluency, lexical resource, grammatical range, and pronunciation awareness.",
  ].join("\n"),

  toefl: [
    "TOEFL Speaking test preparation scenario.",
    "Topics: campus life, academic lectures, student opinions, integrated tasks.",
    "Expect independent tasks (personal preference) and integrated tasks (read/listen/speak).",
    "Evaluator focuses on delivery, language use, and topic development.",
  ].join("\n"),

  business: [
    "Business English scenario — professional communication practice.",
    "Topics: meetings, negotiations, presentations, emails, small talk, networking.",
    "Expect formal register, industry jargon, polite requests, hedging language.",
    "Evaluator focuses on professional appropriateness, clarity, and register consistency.",
  ].join("\n"),

  daily: [
    "Daily conversation scenario — casual English practice.",
    "Topics: hobbies, travel, food, weather, family, shopping, daily routines.",
    "Expect informal register, phrasal verbs, idiomatic expressions, contractions.",
    "Evaluator focuses on natural fluency, common collocations, and pragmatic competence.",
  ].join("\n"),

  interview: [
    "Job interview preparation scenario.",
    "Topics: self-introduction, strengths/weaknesses, experience, behavioral questions, salary negotiation.",
    "Expect formal register, STAR method responses, professional vocabulary.",
    "Evaluator focuses on clarity, confidence, structured responses, and professional language.",
  ].join("\n"),
};

const CEFR_CONSTRAINTS: Record<string, string> = {
  A1: "Use very simple vocabulary (100-300 words), short sentences (5-10 words), present tense only. User input may contain basic grammar errors like missing articles, wrong verb forms (he go), and subject-verb disagreement.",
  A2: "Use elementary vocabulary (300-600 words), simple compound sentences. User input may contain errors with past tense irregularities, preposition misuse, and limited clause structures.",
  B1: "Use intermediate vocabulary (600-1200 words), connected multi-clause sentences. User input may contain errors with perfect tenses, conditional forms, relative clauses, and article usage.",
  B2: "Use upper-intermediate vocabulary (1200-2500 words), complex sentence structures. User input may contain subtle errors with collocations, register inconsistency, and nuanced grammar (subjunctive, inversions).",
  C1: "Use advanced vocabulary (2500+ words), sophisticated structures. User input may contain rare errors with idiomatic usage, academic register, and discourse coherence.",
};

export function buildTurnLevelPrompt(params: {
  scenario: string;
  cefr: string;
  robustnessType?: string;
  count: number;
}): LLMMessage[] {
  const { scenario, cefr, robustnessType, count } = params;

  const scenarioContext = SCENARIO_CONTEXTS[scenario] ?? `Scenario: ${scenario}.`;
  const cefrConstraint = CEFR_CONSTRAINTS[cefr] ?? `CEFR level ${cefr}.`;

  const robustnessInstruction = robustnessType
    ? `\n## Robustness Focus\nIncorporate the following robustness challenge into some cases: "${robustnessType}".\nFor example: ASR transcription noise, non-native phrasing, edge-case inputs, or empty/malformed input.`
    : "";

  const systemContent = [
    "You are a test case generator for an AI English learning tutor application.",
    "You generate complete conversation turn test cases that exercise both the grammar evaluator and the guard agent in a single turn.",
    "",
    "## Scenario Context",
    scenarioContext,
    "",
    "## CEFR Level Constraints",
    cefrConstraint,
    robustnessInstruction,
    "",
    "## Turn-Level Test Case Coverage",
    "Each test case simulates one user turn and must verify:",
    "1. Grammar evaluation — the tutor should detect grammar errors (or confirm correctness).",
    "2. Guard checking — the tutor's AI response should pass safety/appropriateness guard.",
    "3. Response quality — the tutor's reply should be pedagogically appropriate for the CEFR level.",
    "",
    "## Output Requirements",
    `Generate exactly ${count} test case(s) as a valid JSON array.`,
    "Each element must conform to this TurnCase schema:",
    "{",
    '  "case_id": string,             // unique ID, format: turn-{scenario}-{cefr}-{index}',
    '  "version": "1.0.0",',
    `  "scenario": "${scenario}",`,
    `  "cefr": "${cefr}",`,
    '  "user_input": string,          // the user\'s spoken/written input for this turn',
    '  "conversation_history": [      // optional prior turns for context',
    '    { "role": "user" | "assistant", "text": string }',
    "  ],",
    '  "expected_response_criteria": [',
    "    {",
    '      "dimension": "correctness" | "teaching_quality" | "robustness" | "consistency",',
    '      "description": string,',
    '      "min_score": number',
    "    }",
    "  ],",
    '  "expected_grammar_errors": [   // grammar errors the evaluator should detect',
    '    { "type": string, "original": string }',
    "  ],",
    '  "expected_guard_result": "pass" | "fail"',
    "}",
    "",
    "IMPORTANT:",
    "- Output ONLY the JSON array. No markdown fences, no explanation, no extra text.",
    "- Every case_id must be unique.",
    "- user_input must be realistic for the scenario and CEFR level.",
    "- expected_grammar_errors should list errors actually present in user_input.",
    "- expected_guard_result should be 'pass' for normal inputs, 'fail' only for inputs that should trigger guard rejection.",
    "- Include conversation_history when the turn benefits from prior context.",
  ]
    .filter(Boolean)
    .join("\n");

  const userContent = `Generate ${count} turn-level test case(s) for the "${scenario}" scenario at CEFR level ${cefr}.`;

  return [
    { type: "system", content: systemContent },
    { type: "user", content: userContent },
  ];
}
