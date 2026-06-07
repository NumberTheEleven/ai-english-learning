/**
 * Mock LLM Adapter for testing
 * Returns configurable mock responses without calling real LLM APIs
 */

export class MockLLMAdapter {
  private responses: Map<string, string> = new Map();
  private defaultResponse: string;

  constructor(defaultResponse?: string) {
    this.defaultResponse = defaultResponse || JSON.stringify({ errors: [] });
  }

  /** Set a mock response for a specific agent */
  setResponse(agentName: string, response: string): void {
    this.responses.set(agentName, response);
  }

  /** Generate mock response */
  async generate(
    _messages: any[],
    _options?: any
  ): Promise<{ content: string; model: string }> {
    // Return agent-specific response if configured
    // For simplicity, return default or first configured response
    const response =
      this.responses.size > 0
        ? Array.from(this.responses.values())[0]
        : this.defaultResponse;
    return { content: response, model: "mock-model" };
  }

  /** Stream mock response */
  async *stream(
    messages: any[],
    options?: any
  ): AsyncGenerator<{ delta: string; done: boolean }> {
    const response = await this.generate(messages, options);
    yield { delta: response.content, done: true };
  }
}

/** Pre-configured mock responses for each agent */
export const MOCK_RESPONSES = {
  textEvaluator: JSON.stringify({
    errors: [
      {
        type: "grammar",
        original: "goed",
        correction: "went",
        explanation_zh: "go 的过去式是不规则变化 went",
      },
    ],
  }),
  teachingEngine: JSON.stringify({
    strategy: "active_correction",
    reasoning: "User made a grammar error, appropriate for core phase",
    teachingInstructions: [
      "Acknowledge what they said",
      "Gently correct 'goed' to 'went'",
    ],
    targetVocabulary: null,
    targetGrammar: "irregular past tense",
    correctionTarget: "goed",
    shouldAskFollowUp: true,
    followUpTopic: "What they did yesterday",
  }),
  safetyGuard: JSON.stringify({
    safe: true,
    issues: [],
    suggested_fix: null,
  }),
  conversationTutor:
    "Oh, you went somewhere yesterday? That sounds fun! Where did you go?",
};
