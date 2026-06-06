import type { RunnableConfig } from "@langchain/core/runnables";
import type { ConversationEntry } from "../state";
import { buildConversationSystemPrompt } from "../prompts/conversation.system";
import { DeepSeekAdapter } from "@/lib/adapters/deepseek.adapter";

interface ConversationAgentInput {
  transcriptText: string;
  cefrLevel: string;
  scenario: string;
  profileFacts: Record<string, unknown>;
  conversationHistory: ConversationEntry[];
}

export async function conversationAgentNode(
  state: ConversationAgentInput,
  _config?: RunnableConfig
) {
  const { transcriptText, cefrLevel, scenario, profileFacts, conversationHistory } = state;

  // Build system prompt
  const systemPrompt = buildConversationSystemPrompt({
    cefrLevel,
    scenario,
    profileFacts,
  });

  // Build conversation context (last 10 turns)
  const recentHistory = conversationHistory.slice(-10);
  const contextMessages = recentHistory.map((entry) => ({
    type: entry.role as "user" | "assistant",
    content: entry.text,
  }));

  // Full message list
  const messages = [
    { type: "system" as const, content: systemPrompt },
    ...contextMessages,
    { type: "user" as const, content: transcriptText },
  ];

  // Call DeepSeek to generate AI response
  let aiResponseText = "";
  try {
    const llm = new DeepSeekAdapter({ temperature: 0.8, maxTokens: 512 });
    const result = await llm.generate(messages);
    aiResponseText = result.content.trim();
  } catch {
    aiResponseText = "I'm sorry, I had trouble processing that. Could you say it again?";
  }

  const now = Date.now();
  const newEntries: ConversationEntry[] = [
    { role: "user", text: transcriptText, timestamp: now },
    { role: "assistant", text: aiResponseText, timestamp: now + 1 },
  ];

  return {
    aiResponseText,
    conversationHistory: newEntries,
  };
}
