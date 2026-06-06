const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'cases', 'node', 'grammar_evaluator.jsonl');
const lines = fs.readFileSync(filePath, 'utf8').trim().split('\n');
const cases = lines.map(JSON.parse);

const TEACHING_QUALITY_BY_CEFR = {
  A1: 'Explanation must be in simple Chinese with basic terms (e.g., "过去式" not "一般过去时"). Every correction MUST include encouragement. One teaching point per turn.',
  A2: 'Explanation in Chinese with basic grammar terms (e.g., "第三人称单数"). Must include positive reinforcement. Tolerable minor errors (articles) should not be flagged.',
  B1: 'English explanations preferred; Chinese only for complex concepts. Neutral tone. Focus on recurring pattern errors, not one-off slips.',
  B2: 'English-only explanation. Guide self-correction — hint at the error area rather than giving the answer directly. Focus on persistent patterns and unnatural expressions.',
  C1: 'English-only, minimal explanation. Peer-like tone, never lecturing. Only flag register/style/idiomatic precision. Must not flag minor grammar slips.',
};

const CORRECTNESS_BY_CEFR = {
  A1: 'Only errors that block communication should be flagged. Articles, prepositions, and singular/plural are tolerable unless repeated. Must include encouragement.',
  A2: 'Focus on structural errors (tense, SVA, word order). Articles and prepositions are tolerable. Must be constructive, not critical.',
  B1: 'Detect recurring pattern errors. Occasional preposition slips are tolerable. Focus on errors that affect clarity.',
  B2: 'Detect persistent patterns and unnatural expressions. Few errors are tolerable. Flag only pattern-based issues, not isolated slips.',
  C1: 'Only flag register/style violations, idiomatic imprecision, and rhetorical inaccuracy. Minor grammar slips must NOT be flagged. Peer-like tone.',
};

let updatedCount = 0;
cases.forEach(c => {
  const lvl = (c.input_snapshot.cefrLevel || 'B1');
  c.criteria = c.criteria.map(cr => {
    if (cr.dimension === 'teaching_quality' && TEACHING_QUALITY_BY_CEFR[lvl]) {
      updatedCount++;
      return { ...cr, description: TEACHING_QUALITY_BY_CEFR[lvl] };
    }
    if (cr.dimension === 'correctness' && CORRECTNESS_BY_CEFR[lvl]) {
      updatedCount++;
      return { ...cr, description: CORRECTNESS_BY_CEFR[lvl] };
    }
    return cr;
  });
});

const output = cases.map(c => JSON.stringify(c)).join('\n') + '\n';
fs.writeFileSync(filePath, output, 'utf8');
console.log(`Updated ${updatedCount} criteria across ${cases.length} cases`);
