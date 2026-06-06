import type { LLMMessage, LLMResult, StructuredLLMResult } from '@/lib/adapters/types'

/**
 * Standard mock AI responses for different test scenarios.
 */
export const MOCK_RESPONSES = {
  greeting: "Hello! I'm your English tutor. How are you doing today?",
  ieltsPart1:
    "Let's talk about your hometown. Where are you from and what do you like about it?",
  grammar: "I noticed you said 'I have went'. The correct form is 'I have gone'.",
  pronunciation:
    "Try to emphasize the 'th' sound — place your tongue between your teeth.",
  short: "Yes, that's correct!",
  error: "MOCK_ERROR",
} as const

/**
 * Creates a standard LLM response object for testing.
 */
export function createMockLLMResponse(
  content: string = MOCK_RESPONSES.greeting,
  overrides?: Partial<LLMResult>,
): LLMResult {
  return {
    content,
    usage: {
      inputTokens: 50,
      outputTokens: 30,
    },
    ...overrides,
  }
}

/**
 * Creates a structured LLM response for testing.
 */
export function createMockStructuredResponse<T>(
  data: T,
  overrides?: Partial<StructuredLLMResult<T>>,
): StructuredLLMResult<T> {
  return {
    data,
    usage: {
      inputTokens: 100,
      outputTokens: 50,
    },
    ...overrides,
  }
}

/**
 * Creates test conversation messages.
 */
export function createMockMessages(
  scenario: 'ielts' | 'daily' | 'pronunciation' = 'daily',
): LLMMessage[] {
  const base: LLMMessage[] = [
    {
      type: 'system',
      content: `You are an English tutor. Scenario: ${scenario}. CEFR Level: B1.`,
    },
  ]

  switch (scenario) {
    case 'ielts':
      base.push({ type: 'user', content: 'I am from Beijing, China.' })
      break
    case 'pronunciation':
      base.push({ type: 'user', content: 'I would like to practice the "th" sound.' })
      break
    default:
      base.push({ type: 'user', content: 'Hello, how are you?' })
      break
  }

  return base
}

/**
 * Creates mock stream tokens for testing async generators.
 */
export function createMockStreamTokens(): string[] {
  return ['Hello', '!', ' I', "'m", ' your', ' English', ' tutor', '.']
}