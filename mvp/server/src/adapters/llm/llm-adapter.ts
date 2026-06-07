/**
 * Unified LLM Adapter
 * 一个类处理所有 LLM 提供商（Anthropic / OpenAI-compatible）
 */

import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOpenAI } from "@langchain/openai";
import { ModelConfig, getModelConfig, AgentModelMapping } from "./config.js";
import { LLMMessage, LLMResponse, LLMStreamChunk, LLMGenerateOptions } from "../types.js";

type LangChainClient = ChatAnthropic | ChatOpenAI;

/**
 * 统一 LLM 适配器
 *
 * 用法：
 *   const adapter = new LLMAdapter("conversation-tutor");
 *   const response = await adapter.generate(messages);
 *
 * 模型切换：
 *   - 修改 config.ts 中的 DEFAULT_AGENT_MODELS
 *   - 或设置环境变量 AGENT_MODEL_CONVERSATION_TUTOR=deepseek-v4-pro
 */
export class LLMAdapter {
  readonly agentName: string;
  readonly config: ModelConfig;
  private client: LangChainClient;

  constructor(agentName: keyof AgentModelMapping) {
    this.agentName = agentName;
    this.config = getModelConfig(agentName);
    this.client = this.createClient();
  }

  private createClient(): LangChainClient {
    const { provider, model, baseURL, apiKeyEnv, maxTokens, temperature } = this.config;
    const apiKey = process.env[apiKeyEnv];

    if (!apiKey) {
      throw new Error(`Environment variable ${apiKeyEnv} not set for agent ${this.agentName}`);
    }

    if (provider === "anthropic") {
      return new ChatAnthropic({
        model,
        temperature: temperature ?? 0.7,
        maxTokens: maxTokens ?? 4096,
        apiKey,
      });
    } else {
      // openai-compatible (OpenAI, DeepSeek, Qwen, etc.)
      return new ChatOpenAI({
        model,
        temperature: temperature ?? 0.7,
        maxTokens: maxTokens ?? 4096,
        apiKey,
        configuration: baseURL ? { baseURL } : undefined,
      });
    }
  }

  /**
   * 生成完整回复
   */
  async generate(
    messages: LLMMessage[],
    options?: LLMGenerateOptions
  ): Promise<LLMResponse> {
    const formattedMessages = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const invokeOptions: any = {};
    if (options?.temperature !== undefined) invokeOptions.temperature = options.temperature;
    if (options?.maxTokens !== undefined) invokeOptions.max_tokens = options.maxTokens;
    if (options?.topP !== undefined) invokeOptions.top_p = options.topP;
    if (options?.stop !== undefined) invokeOptions.stop_sequences = options.stop;

    const response = await this.client.invoke(formattedMessages, invokeOptions);

    return {
      content: response.content as string,
      model: this.config.model,
      usage: {
        promptTokens: 0, // LangChain doesn't expose this directly
        completionTokens: 0,
        totalTokens: 0,
      },
    };
  }

  /**
   * 流式生成回复
   */
  async *stream(
    messages: LLMMessage[],
    options?: LLMGenerateOptions
  ): AsyncGenerator<LLMStreamChunk> {
    const formattedMessages = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const streamOptions: any = {};
    if (options?.temperature !== undefined) streamOptions.temperature = options.temperature;
    if (options?.maxTokens !== undefined) streamOptions.max_tokens = options.maxTokens;
    if (options?.topP !== undefined) streamOptions.top_p = options.topP;
    if (options?.stop !== undefined) streamOptions.stop_sequences = options.stop;

    const stream = await this.client.stream(formattedMessages, streamOptions);

    for await (const chunk of stream) {
      const content = chunk.content as string;
      if (content) {
        yield {
          delta: content,
          done: false,
        };
      }
    }

    yield {
      delta: "",
      done: true,
    };
  }

  /**
   * 获取当前模型信息
   */
  getModelInfo() {
    return {
      agent: this.agentName,
      model: this.config.model,
      provider: this.config.provider,
    };
  }
}
