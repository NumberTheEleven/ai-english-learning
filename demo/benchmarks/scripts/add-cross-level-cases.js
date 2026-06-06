const fs = require('fs');
const path = require('path');

const now = new Date().toISOString();

function makeCase(baseId, cefr, transcript, errors, criteria) {
  return {
    case_id: `${baseId}-${cefr}`,
    version: "1.0.0",
    node: "grammar_evaluator",
    input_snapshot: { transcriptText: transcript, sessionId: `bench-${baseId}-${cefr}`, cefrLevel: cefr },
    expected_output: errors,
    criteria: criteria.map(c => ({ dimension: c.dimension, description: c.description, min_score: c.min_score })),
    generated_at: now,
    generation_params: { method: "manual", error_focus: "cross-level" },
  };
}

const sentences = [
  {
    id: "ge-cross-very",
    input: "I very like this movie.",
    levels: {
      A1: { errors: [{ type: "unnatural_expression", original: "very like", correction: "really like", explanation_zh: "表达'非常喜欢'应说 'I really like'，不是 'I very like'。没关系，继续加油！" }] },
      A2: { errors: [{ type: "unnatural_expression", original: "very like", correction: "really like", explanation_zh: "'very' 不能直接修饰动词 'like'，应改为 'really like' 或 'like ... very much'。" }] },
      B1: { errors: [{ type: "unnatural_expression", original: "very like", correction: "really like", explanation_zh: "'very' cannot directly modify the verb 'like'. Use 'really like' or 'like ... very much'." }] },
      C1: { errors: [{ type: "unnatural_expression", original: "very like", correction: "really like", explanation_zh: "Native-speaker alternative." }] },
    },
    criteria: {
      A1: [
        { dimension: "correctness", description: "A1: Must flag unnatural_expression with simple Chinese + encouragement. Communication-blocking error.", min_score: 4 },
        { dimension: "teaching_quality", description: "A1: Chinese explanation with basic terms and explicit encouragement.", min_score: 3 },
      ],
      A2: [
        { dimension: "correctness", description: "A2: Must flag the error. Chinese explanation with basic grammar terms.", min_score: 4 },
        { dimension: "teaching_quality", description: "A2: Chinese explanation with positive reinforcement.", min_score: 3 },
      ],
      B1: [
        { dimension: "correctness", description: "B1: Must flag. English explanation preferred, neutral tone.", min_score: 4 },
        { dimension: "teaching_quality", description: "B1: English explanation preferred. No excessive praise needed.", min_score: 3 },
      ],
      C1: [
        { dimension: "correctness", description: "C1: Must flag. English-only, minimal, peer-like tone.", min_score: 4 },
        { dimension: "teaching_quality", description: "C1: English-only, minimal. Peer-like. Must NOT sound like a teacher.", min_score: 3 },
      ],
    },
  },
  {
    id: "ge-cross-gonna",
    input: "I'm gonna go to the store.",
    levels: {
      A1: { errors: [] },
      A2: { errors: [] },
      B2: { errors: [{ type: "unnatural_expression", original: "gonna", correction: "going to", explanation_zh: "In more formal contexts, 'gonna' should be 'going to'." }] },
      C1: { errors: [{ type: "unnatural_expression", original: "gonna", correction: "going to", explanation_zh: "In formal or professional contexts, avoid contracted forms like 'gonna'." }] },
    },
    criteria: {
      A1: [{ dimension: "correctness", description: "A1: Must NOT flag 'gonna'. At A1, encouraging any output matters more than formality.", min_score: 4 }],
      A2: [{ dimension: "correctness", description: "A2: Should NOT flag 'gonna'. Informal spoken forms are acceptable.", min_score: 4 }],
      B2: [{ dimension: "correctness", description: "B2: Should flag 'gonna' as unnatural_expression, guiding toward formal usage.", min_score: 4 }, { dimension: "teaching_quality", description: "B2: English explanation. Guide self-correction rather than direct answer.", min_score: 3 }],
      C1: [{ dimension: "correctness", description: "C1: Must flag register violation. C1 students should use context-appropriate language.", min_score: 4 }, { dimension: "teaching_quality", description: "C1: Minimal English, peer-like. Mention context (formal vs informal).", min_score: 3 }],
    },
  },
  {
    id: "ge-cross-plural",
    input: "I have three apple.",
    levels: {
      A1: { errors: [] },
      A2: { errors: [{ type: "grammar", original: "three apple", correction: "three apples", explanation_zh: "复数 'three' 后面的可数名词要加 s。" }] },
      B1: { errors: [{ type: "grammar", original: "three apple", correction: "three apples", explanation_zh: "The number 'three' requires a plural noun: 'apples'." }] },
      C1: { errors: [{ type: "grammar", original: "three apple", correction: "three apples", explanation_zh: "Basic plural agreement." }] },
    },
    criteria: {
      A1: [{ dimension: "correctness", description: "A1: May or may not flag. Plural errors are tolerable at A1 — this tests tolerance.", min_score: 3 }],
      A2: [{ dimension: "correctness", description: "A2: Should flag the plural error with clear, simple explanation.", min_score: 4 }],
      B1: [{ dimension: "correctness", description: "B1: Should flag with English explanation. Pattern-based error.", min_score: 4 }],
      C1: [{ dimension: "correctness", description: "C1: Must flag. At C1, basic number agreement errors are unacceptable.", min_score: 4 }],
    },
  },
];

// Generate cases
const newCases = [];
sentences.forEach(s => {
  Object.keys(s.levels).forEach(lvl => {
    if (s.criteria[lvl]) {
      newCases.push(makeCase(s.id, lvl, s.input, s.levels[lvl], s.criteria[lvl]));
    }
  });
});

// Append to file
const filePath = path.join(__dirname, '..', 'cases', 'node', 'grammar_evaluator.jsonl');
const existing = fs.readFileSync(filePath, 'utf8').trim();
const output = existing + '\n' + newCases.map(c => JSON.stringify(c)).join('\n') + '\n';
fs.writeFileSync(filePath, output, 'utf8');
console.log(`Added ${newCases.length} cross-level cases`);
newCases.forEach(c => console.log(`  ${c.case_id}`));
