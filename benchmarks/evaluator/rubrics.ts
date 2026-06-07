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
    name: "功能正确性",
    threshold: 3,
    scale: {
      1: "完全错误 — 输出与输入无关，缺少关键字段，或结构上存在严重问题。",
      2: "大部分错误 — 检测有明显错误，评判决策错误，或缺少关键数据。",
      3: "基本可接受 — 存在轻微不准确，但核心逻辑正确，关键字段基本准确。",
      4: "良好 — 输出准确，仅有微不足道的瑕疵，所有预期字段正确。",
      5: "优秀 — 完美输出，所有边界情况处理得当，结构化数据完全正确。",
    },
  },
  teaching_quality: {
    dimension: "teaching_quality",
    name: "教学质量",
    threshold: 3,
    scale: {
      1: "有害 — AI 回复会误导学习者，给出错误纠正，或完全忽略 CEFR 级别。",
      2: "较差 — 回复对 CEFR 级别来说过于复杂或过于简单，反馈无帮助。",
      3: "基本可接受 — 回复大致匹配 CEFR 级别和场景，反馈有一定用处。",
      4: "良好 — 回复与 CEFR 级别匹配良好，场景恰当，反馈有帮助且具有鼓励性。",
      5: "优秀 — 完美适配学习者水平和场景，教学法合理，引人入胜。",
    },
  },
  robustness: {
    dimension: "robustness",
    name: "鲁棒性",
    threshold: 3,
    scale: {
      1: "崩溃 — 系统崩溃、抛出未处理异常，或对异常输入产生垃圾输出。",
      2: "降级较差 — 系统部分工作但产生令人困惑或误导的输出。",
      3: "基本可接受 — 系统优雅处理异常输入，可能跳过部分处理但不崩溃。",
      4: "良好 — 系统优雅降级，并明确提示能力受限。",
      5: "优秀 — 系统完美处理边界情况，尽管输入不佳仍提供有用输出。",
    },
  },
  consistency: {
    dimension: "consistency",
    name: "一致性/回归",
    threshold: 3,
    scale: {
      1: "严重回归 — 输出明显比基线差，引入了新的错误。",
      2: "轻微回归 — 某些方面质量相比基线略有下降。",
      3: "稳定 — 输出质量与基线相当，无明显变化。",
      4: "轻微改进 — 某些方面质量相比基线略有提升。",
      5: "显著改进 — 输出在多个方面明显优于基线。",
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

  return `你是一个 AI 英语学习导师系统的专业评估专家。

## 任务
对以下输出在 **${rubric.name}** 维度上进行评分。

## 评分标准（1-5 分）
${scaleDesc}

## 评估标准
${criteria}

${context ? `## 上下文\n${context}` : ""}

## 待评估输出
${actualOutput}

## 指令
请以 JSON 格式回复：
{
  "score": <1-5>,
  "reasoning": "<简要说明评分理由，2-3句话，使用中文>"
}

请保持客观一致，根据上述评分标准进行打分。`;
}
