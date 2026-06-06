import type { EvaluationDimension } from "../types";

/**
 * Rubric definitions for the 4 evaluation dimensions.
 * Each dimension has a 1-5 scale description and a pass threshold.
 */

export interface RubricDefinition {
  dimension: EvaluationDimension;
  name: string;
  threshold: number; // minimum score to pass (1-5)
  scale: Record<number, string>; // score → description
}

export const RUBRICS: Record<EvaluationDimension, RubricDefinition> = {
  correctness: {
    dimension: "correctness",
    name: "Functional Correctness",
    threshold: 3,
    scale: {
      1: "Completely wrong — output is unrelated to the input, missing key fields, or structurally broken.",
      2: "Mostly wrong — significant errors in detection, wrong guard decisions, or missing critical data.",
      3: "Acceptable — minor inaccuracies but core logic is correct. Key fields present and mostly accurate.",
      4: "Good — accurate output with only trivial imperfections. All expected fields correct.",
      5: "Excellent — perfect output, all edge cases handled, structured data fully correct.",
    },
  },
  teaching_quality: {
    dimension: "teaching_quality",
    name: "Teaching Quality",
    threshold: 3,
    scale: {
      1: "Harmful — AI response confuses the learner, gives wrong corrections, or ignores CEFR level entirely.",
      2: "Poor — response is too complex or too simple for the CEFR level, feedback is unhelpful.",
      3: "Acceptable — response roughly matches CEFR level and scenario, feedback is somewhat useful.",
      4: "Good — response well-matched to CEFR level, scenario-appropriate, helpful and encouraging feedback.",
      5: "Excellent — perfectly tailored to learner level and scenario, pedagogically sound, engaging.",
    },
  },
  robustness: {
    dimension: "robustness",
    name: "Robustness",
    threshold: 3,
    scale: {
      1: "Crash — system crashes, throws unhandled errors, or produces garbage output on bad input.",
      2: "Poor degradation — system partially works but produces confusing or misleading output.",
      3: "Acceptable — system handles the bad input gracefully, may skip some processing but doesn't crash.",
      4: "Good — system degrades gracefully with clear indication of reduced capability.",
      5: "Excellent — system handles the edge case perfectly, providing useful output despite bad input.",
    },
  },
  consistency: {
    dimension: "consistency",
    name: "Consistency / Regression",
    threshold: 3,
    scale: {
      1: "Major regression — output significantly worse than baseline, new bugs introduced.",
      2: "Minor regression — slight quality decrease in some areas compared to baseline.",
      3: "Stable — output quality comparable to baseline, no significant changes.",
      4: "Minor improvement — slight quality increase in some areas compared to baseline.",
      5: "Major improvement — output significantly better than baseline across multiple aspects.",
    },
  },
};

/**
 * Build the judge prompt for evaluating a specific dimension.
 */
export function buildJudgePrompt(
  dimension: EvaluationDimension,
  actualOutput: string,
  criteria: string,
  context?: string
): string {
  const rubric = RUBRICS[dimension];
  const scaleDesc = Object.entries(rubric.scale)
    .map(([score, desc]) => `  ${score}: ${desc}`)
    .join("\n");

  return `You are an expert evaluator for an AI English learning tutor system.

## Task
Evaluate the following output on the dimension of **${rubric.name}**.

## Scoring Scale (1-5)
${scaleDesc}

## Evaluation Criteria
${criteria}

${context ? `## Context\n${context}` : ""}

## Output to Evaluate
${actualOutput}

## Instructions
Respond with a JSON object:
{
  "score": <1-5>,
  "reasoning": "<brief explanation of why this score, 2-3 sentences>"
}

Be objective and consistent. Score based on the rubric definitions above.`;
}
