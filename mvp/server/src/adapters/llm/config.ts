/**
 * LLM Provider Configuration
 * 定义所有可用模型和 Agent 分配关系
 */

import { AgentModelMapping } from "../types.js";

export type LLMProviderFamily = "anthropic" | "openai-compatible";

export interface ModelConfig {
  provider: LLMProviderFamily;
  model: string;           // API 模型 ID
  baseURL?: string;        // OpenAI-compatible 需要指定 baseURL
  apiKeyEnv: string;       // 环境变量名（不含 $）
  maxTokens?: number;
  temperature?: number;
}

/**
 * 模型注册表：所有可用模型
 * 新增模型只需在这里添加
 */
export const AVAILABLE_MODELS: Record<string, ModelConfig> = {
  // Claude 系列
  "claude-sonnet-4": {
    provider: "anthropic",
    model: "claude-sonnet-4-20250514",
    apiKeyEnv: "ANTHROPIC_API_KEY",
    maxTokens: 4096,
    temperature: 0.7,
  },

  // GPT 系列
  "gpt-5.5": {
    provider: "openai-compatible",
    model: "gpt-5.5",
    apiKeyEnv: "OPENAI_API_KEY",
    maxTokens: 4096,
    temperature: 0.7,
  },

  // DeepSeek 系列
  "deepseek-v4-pro": {
    provider: "openai-compatible",
    model: "deepseek-chat",
    baseURL: "https://api.deepseek.com/v1",
    apiKeyEnv: "DEEPSEEK_API_KEY",
    maxTokens: 4096,
    temperature: 0.7,
  },

  // Qwen 系列
  "qwen3.7-max": {
    provider: "openai-compatible",
    model: "qwen-max",
    baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    apiKeyEnv: "QWEN_API_KEY",
    maxTokens: 4096,
    temperature: 0.7,
  },
};

/**
 * 默认 Agent 模型分配（可被环境变量覆盖）
 */
export const DEFAULT_AGENT_MODELS: AgentModelMapping = {
  "conversation-tutor": "deepseek-v4-pro",
  "teaching-engine": "deepseek-v4-pro",
  "text-evaluator": "deepseek-v4-pro",
  "safety-guard": "deepseek-v4-pro",
  "teaching-strategist": "deepseek-v4-pro",
  "response-agent": "deepseek-v4-pro",
  "scene-evaluator": "deepseek-v4-pro",
};

/**
 * 从环境变量读取 Agent 模型配置
 * 支持 AGENT_MODEL_xxx 环境变量覆盖默认配置
 *
 * 示例：
 * AGENT_MODEL_CONVERSATION_TUTOR=deepseek-v4-pro
 * AGENT_MODEL_TEXT_EVALUATOR=qwen3.7-max
 */
export function loadAgentModels(): AgentModelMapping {
  const config = { ...DEFAULT_AGENT_MODELS };

  // 读取环境变量覆盖
  const envMap: Record<keyof AgentModelMapping, string> = {
    "conversation-tutor": "AGENT_MODEL_CONVERSATION_TUTOR",
    "teaching-engine": "AGENT_MODEL_TEACHING_ENGINE",
    "text-evaluator": "AGENT_MODEL_TEXT_EVALUATOR",
    "safety-guard": "AGENT_MODEL_SAFETY_GUARD",
    "teaching-strategist": "AGENT_MODEL_TEACHING_STRATEGIST",
    "response-agent": "AGENT_MODEL_RESPONSE_AGENT",
    "scene-evaluator": "AGENT_MODEL_SCENE_EVALUATOR",
  };

  for (const [agent, envKey] of Object.entries(envMap)) {
    const envValue = process.env[envKey];
    if (envValue && AVAILABLE_MODELS[envValue]) {
      config[agent as keyof AgentModelMapping] = envValue;
    }
  }

  return config;
}

/**
 * 获取指定 Agent 的模型配置
 */
export function getModelConfig(agentName: keyof AgentModelMapping): ModelConfig {
  const models = loadAgentModels();
  const modelKey = models[agentName];
  const config = AVAILABLE_MODELS[modelKey];

  if (!config) {
    throw new Error(
      `Model '${modelKey}' not found in AVAILABLE_MODELS for agent '${agentName}'`
    );
  }

  return config;
}
