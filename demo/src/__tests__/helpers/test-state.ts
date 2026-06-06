import type {
  ConversationEntry,
  PronunciationScores,
  PhonemeError,
  GrammarError,
  ProfileFact,
} from '@/lib/agents/state'

/**
 * Creates a complete test LearnerState with sensible defaults.
 * All fields have defaults so callers can override only what they need.
 *
 * Usage:
 *   const state = createTestLearnerState({ transcriptText: 'Hello' })
 *   const state = createTestLearnerState({ cefrLevel: 'C1', scenario: 'ielts' })
 */
export function createTestLearnerState(overrides?: Partial<TestLearnerState>) {
  return {
    sessionId: 'test-session-001',
    userId: 1,
    currentMode: 'free_talk' as const,
    scenario: 'daily',
    cefrLevel: 'B1',
    transcriptText: '',
    isFinalTranscript: false,
    conversationHistory: [] as ConversationEntry[],
    aiResponseText: '',
    guardPassed: true,
    guardRetryCount: 0,
    guardReason: '',
    pronunciationScores: null as PronunciationScores | null,
    phonemeErrors: [] as PhonemeError[],
    grammarErrors: [] as GrammarError[],
    profileFacts: {} as Record<string, unknown>,
    error: null as string | null,
    sessionComplete: false,
    messages: [] as string[],
    ...overrides,
  }
}

/**
 * The shape of a test LearnerState (matches LangGraph Annotation fields).
 */
export interface TestLearnerState {
  sessionId: string
  userId: number
  currentMode: 'free_talk' | 'pronunciation'
  scenario: string
  cefrLevel: string
  transcriptText: string
  isFinalTranscript: boolean
  conversationHistory: ConversationEntry[]
  aiResponseText: string
  guardPassed: boolean
  guardRetryCount: number
  guardReason: string
  pronunciationScores: PronunciationScores | null
  phonemeErrors: PhonemeError[]
  grammarErrors: GrammarError[]
  profileFacts: Record<string, unknown>
  error: string | null
  sessionComplete: boolean
  messages: string[]
}

/**
 * Creates a conversation history with N turns for testing.
 */
export function createTestConversationHistory(
  turns: number = 3,
): ConversationEntry[] {
  const history: ConversationEntry[] = []
  for (let i = 0; i < turns; i++) {
    history.push({
      role: 'user',
      text: `This is user message ${i + 1}.`,
      timestamp: Date.now() + i * 1000,
    })
    history.push({
      role: 'assistant',
      text: `This is assistant response ${i + 1}.`,
      timestamp: Date.now() + i * 1000 + 500,
    })
  }
  return history
}

/**
 * Creates a test grammar error.
 */
export function createTestGrammarError(
  overrides?: Partial<GrammarError>,
): GrammarError {
  return {
    errorType: 'tense',
    originalText: 'I have went to the store.',
    correctedText: 'I have gone to the store.',
    explanationCn: '过去分词使用错误，went 应改为 gone',
    ...overrides,
  }
}

/**
 * Creates test pronunciation scores.
 */
export function createTestPronunciationScores(
  overrides?: Partial<PronunciationScores>,
): PronunciationScores {
  return {
    accuracyScore: 85,
    fluencyScore: 80,
    completenessScore: 90,
    prosodyScore: 75,
    pronScore: 82,
    ...overrides,
  }
}

/**
 * Creates a test profile fact.
 */
export function createTestProfileFact(
  overrides?: Partial<ProfileFact>,
): ProfileFact {
  return {
    type: 'interest',
    value: 'music',
    source: 'extracted',
    confidence: 0.9,
    ...overrides,
  }
}