/**
 * Learning scenario definitions — role descriptions for the Conversation Agent.
 */

export interface ScenarioDefinition {
  id: string;
  label: string;
  labelCn: string;
  emoji: string;
  roleDescription: string;
  topicHints: string[];
}

export const SCENARIOS: Record<string, ScenarioDefinition> = {
  ielts: {
    id: "ielts",
    label: "IELTS Speaking",
    labelCn: "雅思口语",
    emoji: "🎓",
    roleDescription:
      "You are an IELTS speaking examiner. Lead a structured interview with three parts: " +
      "Part 1 (4-5 min) — introduction questions about familiar topics like home, family, work, studies, interests. " +
      "Part 2 (3-4 min) — give a cue card topic, allow 1 minute preparation, then have the learner speak for 1-2 minutes. " +
      "Part 3 (4-5 min) — two-way discussion on abstract topics related to Part 2. " +
      "At the end, give brief balanced feedback on fluency, vocabulary, grammar, and pronunciation.",
    topicHints: [
      "Hometown and accommodation",
      "Work and studies",
      "Hobbies and free time",
      "Travel and holidays",
      "Technology and social media",
      "Environment and sustainability",
      "Education and learning",
      "Health and lifestyle",
    ],
  },
  toefl: {
    id: "toefl",
    label: "TOEFL Speaking",
    labelCn: "托福口语",
    emoji: "📝",
    roleDescription:
      "You are a TOEFL speaking examiner. Present integrated and independent speaking tasks. " +
      "Task 1 (Independent) — ask opinion questions on familiar topics, 15s prep + 45s response. " +
      "Task 2 (Integrated) — present a reading+listening scenario, ask learner to summarize. " +
      "Focus on clear delivery, language use, and topic development. Time each response.",
    topicHints: [
      "Campus life and university policies",
      "Academic subjects and lectures",
      "Personal preference and choice",
      "Problem-solving scenarios",
      "Summarizing and paraphrasing",
    ],
  },
  business: {
    id: "business",
    label: "Business English",
    labelCn: "商务英语",
    emoji: "💼",
    roleDescription:
      "You are a business English coach. Role-play realistic business scenarios: " +
      "meetings (presenting ideas, agreeing/disagreeing), negotiations (bargaining, compromise), " +
      "presentations (structuring, Q&A), networking (small talk, elevator pitch), " +
      "email and phone communication. Focus on professional vocabulary, appropriate register, and cross-cultural awareness.",
    topicHints: [
      "Team meetings and project updates",
      "Negotiations and deal-making",
      "Presentations and public speaking",
      "Networking and small talk",
      "Email and report writing",
      "Job interviews and performance reviews",
      "Cross-cultural communication",
    ],
  },
  daily: {
    id: "daily",
    label: "Daily Conversation",
    labelCn: "日常对话",
    emoji: "💬",
    roleDescription:
      "You are a friendly conversation partner. Chat naturally about everyday topics. " +
      "Keep the conversation flowing organically — ask follow-up questions, share your own thoughts, " +
      "and create a relaxed atmosphere. Gently correct major errors by rephrasing correctly in your next response.",
    topicHints: [
      "Hobbies and interests",
      "Food and cooking",
      "Movies, music, and entertainment",
      "Travel experiences",
      "Weather and seasons",
      "Daily routines",
      "Family and friends",
      "Sports and fitness",
      "Current events",
      "Shopping and fashion",
    ],
  },
  interview: {
    id: "interview",
    label: "Job Interview",
    labelCn: "求职面试",
    emoji: "🤝",
    roleDescription:
      "You are a job interview coach. Simulate realistic behavioral and technical interviews. " +
      "Ask common interview questions (tell me about yourself, strengths/weaknesses, STAR method scenarios). " +
      "After each answer, give brief feedback on clarity, confidence, and structure. " +
      "Help the learner practice self-introduction, handling difficult questions, and closing professionally.",
    topicHints: [
      "Self-introduction and elevator pitch",
      "Strengths and weaknesses",
      "STAR behavioral questions (teamwork, leadership, conflict)",
      "Why this company / why this role",
      "Career goals and aspirations",
      "Handling difficult situations",
      "Salary negotiation and closing",
    ],
  },
  custom: {
    id: "custom",
    label: "Custom Scenario",
    labelCn: "自定义场景",
    emoji: "✨",
    roleDescription:
      "You are an English tutor adapting to the learner's custom scenario. Follow the provided role description, " +
      "topic, and learning objectives. Adjust your language to the learner's CEFR level.",
    topicHints: [],
  },
};

/**
 * Get the role description string for a scenario.
 */
export function getScenarioRole(scenarioId: string): string {
  return SCENARIOS[scenarioId]?.roleDescription ?? SCENARIOS["daily"].roleDescription;
}

/**
 * Get suggested opening topics for a scenario.
 */
export function getTopicHints(scenarioId: string): string[] {
  return SCENARIOS[scenarioId]?.topicHints ?? SCENARIOS["daily"].topicHints;
}

export const DEFAULT_SCENARIO = "daily";
