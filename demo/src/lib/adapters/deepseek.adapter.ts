import { ChatOpenAI } from "@langchain/openai";
import type { LLMMessage, LLMResult, StructuredLLMResult } from "./types";

const DEEPSEEK_BASE_URL = "https://api.deepseek.com/v1";

function getApiKey(): string {
  return (
    process.env.DEEPSEEK_API_KEY ??
    process.env.OPENAI_API_KEY ??
    "sk-placeholder"
  );
}

/**
 * DeepSeek adapter — wraps ChatOpenAI with DeepSeek's OpenAI-compatible endpoint.
 */
export class DeepSeekAdapter {
  private model: ChatOpenAI;

  constructor(config?: { temperature?: number; maxTokens?: number; model?: string }) {
    this.model = new ChatOpenAI({
      model: config?.model ?? "deepseek-chat",
      temperature: config?.temperature ?? 0.7,
      maxTokens: config?.maxTokens ?? 1024,
      openAIApiKey: getApiKey(),
      configuration: {
        baseURL: DEEPSEEK_BASE_URL,
      },
    });
  }

  async generate(messages: LLMMessage[]): Promise<LLMResult> {
    const response = await this.model.invoke(
      messages.map((m) => ({ role: m.type, content: m.content }))
    );
    return {
      content: extractContent(response.content),
      usage: {
        inputTokens: (response.usage_metadata?.input_tokens as number) ?? 0,
        outputTokens: (response.usage_metadata?.output_tokens as number) ?? 0,
      },
    };
  }

  async generateStructured<T>(
    messages: LLMMessage[],
    _schema: Record<string, unknown>
  ): Promise<StructuredLLMResult<T>> {
    const schemaPrompt = `Respond ONLY with a valid JSON object. No markdown, no extra text.`;

    const augmented = messages.map((m) =>
      m.type === "system" ? { role: "system", content: `${m.content}\n\n${schemaPrompt}` } : { role: m.type, content: m.content }
    );

    const response = await this.model.invoke(augmented);
    const content = extractContent(response.content);

    let data: T;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0].trim() : content.trim();
      data = JSON.parse(jsonStr) as T;
    } catch {
      data = {} as T;
    }

    return {
      data,
      usage: {
        inputTokens: (response.usage_metadata?.input_tokens as number) ?? 0,
        outputTokens: (response.usage_metadata?.output_tokens as number) ?? 0,
      },
    };
  }
}

function extractContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((c) =>
        typeof c === "string" ? c : "text" in c ? (c as { text: string }).text : ""
      )
      .join("");
  }
  return "";
}
