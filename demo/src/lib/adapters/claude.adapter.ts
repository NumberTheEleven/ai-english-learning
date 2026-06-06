import { ChatAnthropic } from "@langchain/anthropic";
import type { LLMMessage, LLMConfig, LLMResult, StructuredLLMResult } from "./types";

const DEFAULT_MODEL = "claude-sonnet-4-20250514";

export class ClaudeAdapter {
  private model: ChatAnthropic;

  constructor(config?: Partial<LLMConfig>) {
    this.model = new ChatAnthropic({
      model: config?.model ?? DEFAULT_MODEL,
      temperature: config?.temperature ?? 0.7,
      maxTokens: config?.maxTokens ?? 1024,
      streaming: config?.stream ?? false,
      anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    });
  }

  async generate(messages: LLMMessage[]): Promise<LLMResult> {
    const response = await this.model.invoke(messages);
    const content = extractContent(response.content);

    let inputTokens = 0;
    let outputTokens = 0;
    if (response.usage_metadata) {
      inputTokens = response.usage_metadata.input_tokens ?? 0;
      outputTokens = response.usage_metadata.output_tokens ?? 0;
    }

    return { content, usage: { inputTokens, outputTokens } };
  }

  async generateStructured<T>(
    messages: LLMMessage[],
    _schema: Record<string, unknown>
  ): Promise<StructuredLLMResult<T>> {
    // Append JSON formatting instruction to system prompt
    const schemaPrompt = `Respond ONLY with valid JSON matching the following schema. Do not include any other text:\n${JSON.stringify(_schema, null, 2)}`;
    const augmented = messages.map((m) =>
      m.type === "system" ? { ...m, content: `${m.content}\n\n${schemaPrompt}` } : m
    );

    const response = await this.model.invoke(augmented);
    const content = extractContent(response.content);

    let inputTokens = 0;
    let outputTokens = 0;
    if (response.usage_metadata) {
      inputTokens = response.usage_metadata.input_tokens ?? 0;
      outputTokens = response.usage_metadata.output_tokens ?? 0;
    }

    let data: T;
    try {
      // Extract JSON from possible markdown code block
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      const jsonStr = jsonMatch ? jsonMatch[1].trim() : content.trim();
      data = JSON.parse(jsonStr) as T;
    } catch {
      data = { content } as unknown as T;
    }

    return { data, usage: { inputTokens, outputTokens } };
  }

  async *stream(messages: LLMMessage[]): AsyncGenerator<string> {
    const streamModel = new ChatAnthropic({
      model: this.model.model,
      temperature: this.model.temperature,
      maxTokens: this.model.maxTokens,
      streaming: true,
      anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    });

    const stream = await streamModel.stream(messages);
    for await (const chunk of stream) {
      const content = extractContent(chunk.content);
      if (content) yield content;
    }
  }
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
