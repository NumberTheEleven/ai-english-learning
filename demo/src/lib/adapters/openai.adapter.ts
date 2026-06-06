import { ChatOpenAI } from "@langchain/openai";
import type { LLMMessage, LLMConfig, LLMResult, StructuredLLMResult } from "./types";

const INSTANT_MODEL = "gpt-4o-mini";
const PRO_MODEL = "gpt-4o";

export class OpenAIAdapter {
  private instantModel: ChatOpenAI;
  private proModel: ChatOpenAI;
  private currentModel: ChatOpenAI;

  constructor(tier: "instant" | "pro" = "pro", config?: Partial<LLMConfig>) {
    const defaultModel = tier === "instant" ? INSTANT_MODEL : PRO_MODEL;

    this.instantModel = new ChatOpenAI({
      model: INSTANT_MODEL,
      temperature: 0.3,
      maxTokens: 512,
      openAIApiKey: process.env.OPENAI_API_KEY,
    });

    this.proModel = new ChatOpenAI({
      model: PRO_MODEL,
      temperature: config?.temperature ?? 0.5,
      maxTokens: config?.maxTokens ?? 2048,
      openAIApiKey: process.env.OPENAI_API_KEY,
    });

    this.currentModel = new ChatOpenAI({
      model: config?.model ?? defaultModel,
      temperature: config?.temperature ?? (tier === "instant" ? 0.3 : 0.5),
      maxTokens: config?.maxTokens ?? (tier === "instant" ? 512 : 2048),
      openAIApiKey: process.env.OPENAI_API_KEY,
    });
  }

  async generateInstant(messages: LLMMessage[]): Promise<LLMResult> {
    const response = await this.instantModel.invoke(messages);
    return formatResult(response);
  }

  async generatePro(messages: LLMMessage[]): Promise<LLMResult> {
    const response = await this.proModel.invoke(messages);
    return formatResult(response);
  }

  async generate(messages: LLMMessage[]): Promise<LLMResult> {
    const response = await this.currentModel.invoke(messages);
    return formatResult(response);
  }

  async generateStructured<T>(
    messages: LLMMessage[],
    _schema: Record<string, unknown>
  ): Promise<StructuredLLMResult<T>> {
    const schemaPrompt = `Respond ONLY with valid JSON matching this schema. No other text:\n${JSON.stringify(_schema, null, 2)}`;
    const augmented = messages.map((m) =>
      m.type === "system" ? { ...m, content: `${m.content}\n\n${schemaPrompt}` } : m
    );

    const response = await this.currentModel.invoke(augmented);
    const content = extractContent(response.content);

    let inputTokens = 0;
    let outputTokens = 0;
    if (response.usage_metadata) {
      inputTokens = response.usage_metadata.input_tokens ?? 0;
      outputTokens = response.usage_metadata.output_tokens ?? 0;
    }

    let data: T;
    try {
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      const jsonStr = jsonMatch ? jsonMatch[1].trim() : content.trim();
      data = JSON.parse(jsonStr) as T;
    } catch {
      data = { content } as unknown as T;
    }

    return { data, usage: { inputTokens, outputTokens } };
  }

  async *stream(messages: LLMMessage[]): AsyncGenerator<string> {
    const streamModel = new ChatOpenAI({
      model: this.currentModel.model,
      temperature: this.currentModel.temperature,
      maxTokens: this.currentModel.maxTokens,
      streaming: true,
      openAIApiKey: process.env.OPENAI_API_KEY,
    });

    const stream = await streamModel.stream(messages);
    for await (const chunk of stream) {
      const content = extractContent(chunk.content);
      if (content) yield content;
    }
  }
}

function formatResult(response: { content: unknown; usage_metadata?: Record<string, unknown> }): LLMResult {
  let inputTokens = 0;
  let outputTokens = 0;
  if (response.usage_metadata) {
    inputTokens = (response.usage_metadata.input_tokens as number) ?? 0;
    outputTokens = (response.usage_metadata.output_tokens as number) ?? 0;
  }

  return {
    content: extractContent(response.content),
    usage: { inputTokens, outputTokens },
  };
}

function extractContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((c) => (typeof c === "string" ? c : "text" in c ? (c as { text: string }).text : ""))
      .join("");
  }
  return "";
}
