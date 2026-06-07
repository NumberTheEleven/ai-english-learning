import { pgTable, serial, text, timestamp, integer, jsonb, pgEnum, bigint, numeric } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const cefrLevelEnum = pgEnum("cefr_level", ["A1", "A2", "B1", "B2", "C1", "C2"]);
export const sessionPhaseEnum = pgEnum("session_phase", ["init", "warmup", "core", "wrapup", "report"]);

// ============================================================================
// T-201: users, sessions, recordings
// ============================================================================

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  cefrLevel: cefrLevelEnum("cefr_level").notNull().default("B1"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  scenarioId: integer("scenario_id").notNull(), // references scenarios table
  phase: sessionPhaseEnum("phase").notNull().default("init"),
  roundIndex: integer("round_index").notNull().default(0),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
  metadata: jsonb("metadata").default({}),
});

export const recordings = pgTable("recordings", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .references(() => sessions.id, { onDelete: "cascade" })
    .notNull(),
  role: text("role").notNull(), // "user" | "assistant"
  text: text("text").notNull(),
  audioUrl: text("audio_url"), // optional, for future use
  pronunciationScores: jsonb("pronunciation_scores"), // Azure Speech scores
  grammarErrors: jsonb("grammar_errors"), // array of grammar errors
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// T-202: learner_profiles (JSONB for complex nested data)
// ============================================================================

export const learnerProfiles = pgTable("learner_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  cefrLevel: cefrLevelEnum("cefr_level").notNull().default("B1"),
  cefrSubScores: jsonb("cefr_sub_scores").default({
    vocabulary: 0,
    grammar: 0,
    pronunciation: 0,
    fluency: 0,
  }),
  abilityScore: jsonb("ability_score").default({
    overall: 0,
    grammar: 0,
    vocabulary: 0,
    pronunciation: 0,
    fluency: 0,
    cefrLevel: "B1",
    confidence: 0,
    assessedAt: null,
    rounds: 0,
  }),
  vocabMastery: jsonb("vocab_mastery").default({}), // { word: { status, firstSeen, lastReviewed, errorCount } }
  grammarWeakness: jsonb("grammar_weakness").default({}), // { grammar_point: { errorRate, lastSessionCount, trend } }
  pronunciationWeakness: jsonb("pronunciation_weakness").default({}), // { phoneme: { errorRate, alternativeSpoken, lastAssessed } }
  topicProfile: jsonb("topic_profile").default({}),
  // { [topicId: string]: { timesPracticed: number, lastPracticedAt: string, masteryLevel: number (0-1), totalHeardRatio: number } }
  stats: jsonb("stats").default({
    totalSessions: 0,
    totalPracticeMinutes: 0,
    lastSessionDate: null,
    streakDays: 0,
  }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================================================
// T-203: learning_records
// ============================================================================

export const learningRecords = pgTable("learning_records", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  sessionId: integer("session_id")
    .references(() => sessions.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  pronunciationAvg: jsonb("pronunciation_avg"), // { accuracy, fluency, completeness, prosody, overall }
  fluencyAvg: jsonb("fluency_avg"), // numeric score
  grammarErrorDensity: jsonb("grammar_error_density"), // errors per minute
  topGrammarErrors: jsonb("top_grammar_errors"), // array of { type, count, examples }
  topPhonemeErrors: jsonb("top_phoneme_errors"), // array of { phoneme, count, alternatives }
  trendSnapshot: jsonb("trend_snapshot"), // { phaseProgress, difficultyLevel, engagement }
  teachingCoverage: jsonb("teaching_coverage"), // { vocabCovered, grammarCovered, phaseReached }
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// T-204: courses, course_stages, scenarios
// ============================================================================

export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  cefrLevel: cefrLevelEnum("cefr_level").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courseStages = pgTable("course_stages", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id")
    .references(() => courses.id, { onDelete: "cascade" })
    .notNull(),
  order: integer("order").notNull(),
  name: text("name").notNull(),
  unlockCondition: jsonb("unlock_condition"), // { type, threshold }
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const scenarios = pgTable("scenarios", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // "ielts-part2", "travel", etc.
  name: text("name").notNull(),
  description: text("description"),
  cefrLevel: cefrLevelEnum("cefr_level").notNull(),
  aiRole: text("ai_role").notNull(), // AI's role in this scenario
  teachingPhases: jsonb("teaching_phases").notNull(), // array of TeachingPhase
  vocabulary: jsonb("vocabulary").default([]), // target vocabulary
  grammar: jsonb("grammar").default([]), // target grammar points
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// T-176: topics
// ============================================================================

export const topics = pgTable("topics", {
  id: serial("id").primaryKey(),
  scenarioId: integer("scenario_id")
    .references(() => scenarios.id, { onDelete: "cascade" })
    .notNull(),
  title: text("title").notNull(),
  description: text("description"),
  objective: text("objective").notNull(),
  cefrLevel: cefrLevelEnum("cefr_level").notNull(),
  difficulty: integer("difficulty").notNull(),
  tags: jsonb("tags").default([]),
  vocabulary: jsonb("vocabulary").default([]),
  grammar: jsonb("grammar").default([]),
  sampleOpening: text("sample_opening").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// T-179: topic_history
// ============================================================================

export const topicHistory = pgTable("topic_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  topicId: integer("topic_id")
    .references(() => topics.id, { onDelete: "cascade" })
    .notNull(),
  sessionId: integer("session_id")
    .references(() => sessions.id, { onDelete: "cascade" })
    .notNull(),
  roundIndex: integer("round_index").notNull().default(0),
  heardRatio: numeric("heard_ratio").notNull().default("0"),
  masteryDelta: numeric("mastery_delta").default("0"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// T-205: teaching_decisions
// ============================================================================

export const teachingDecisions = pgTable("teaching_decisions", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .references(() => sessions.id, { onDelete: "cascade" })
    .notNull(),
  roundIndex: integer("round_index").notNull(),
  strategy: text("strategy").notNull(), // teaching strategy chosen
  reasoning: text("reasoning"), // why this strategy
  teachingInstructions: jsonb("teaching_instructions"), // array of instructions
  targetVocabulary: jsonb("target_vocabulary"), // array
  targetGrammar: jsonb("target_grammar"), // array
  correctionTarget: jsonb("correction_target"),
  inputSnapshot: jsonb("input_snapshot"), // evaluation results at decision time
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// T-206: user_course_progress
// ============================================================================

export const userCourseProgress = pgTable("user_course_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  courseId: integer("course_id")
    .references(() => courses.id, { onDelete: "cascade" })
    .notNull(),
  currentStageId: integer("current_stage_id")
    .references(() => courseStages.id),
  completedStages: jsonb("completed_stages").default([]), // array of stage IDs
  lastSessionDate: timestamp("last_session_date"),
  totalSessions: integer("total_sessions").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================================================
// T-Trace: Pipeline Trace (async write, observability)
// ============================================================================

export const traceRuns = pgTable("trace_runs", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull(),
  roundIndex: integer("round_index").notNull(),
  userText: text("user_text").notNull(),
  aiResponse: text("ai_response").notNull(),
  totalDurationMs: integer("total_duration_ms").notNull(),
  stateSnapshot: jsonb("state_snapshot"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const traceNodes = pgTable("trace_nodes", {
  id: serial("id").primaryKey(),
  traceRunId: integer("trace_run_id")
    .references(() => traceRuns.id, { onDelete: "cascade" })
    .notNull(),
  nodeName: text("node_name").notNull(),
  durationMs: integer("duration_ms").notNull(),
  startTime: bigint("start_time", { mode: "number" }),
  endTime: bigint("end_time", { mode: "number" }),
  input: jsonb("input"),
  output: jsonb("output"),
  status: text("status").default("ok").notNull(),
});

// ============================================================================
// Knowledge Graph (per-user skill node tracking)
// ============================================================================

export const knowledgeGraph = pgTable("knowledge_graph", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  nodeType: text("node_type").notNull(),     // 'grammar' | 'vocabulary' | 'phoneme' | 'scene'
  nodeKey: text("node_key").notNull(),       // e.g. 'past_tense', 'word_apple', 'phoneme_th'
  errorCount: integer("error_count").default(0),
  correctCount: integer("correct_count").default(0),
  lastSeenAt: timestamp("last_seen_at"),
  lastErrorAt: timestamp("last_error_at"),
  halfLifeHours: integer("half_life_hours").default(24),
  priority: numeric("priority").default("0"),
  dependencies: jsonb("dependencies").default([]),  // node_key[] this node depends on
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================================================
// Relations
// ============================================================================

export const usersRelations = relations(users, ({ many, one }) => ({
  sessions: many(sessions),
  learnerProfile: one(learnerProfiles, {
    fields: [users.id],
    references: [learnerProfiles.userId],
  }),
  learningRecords: many(learningRecords),
  courseProgress: many(userCourseProgress),
  topicHistory: many(topicHistory),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
  scenario: one(scenarios, {
    fields: [sessions.scenarioId],
    references: [scenarios.id],
  }),
  recordings: many(recordings),
  teachingDecisions: many(teachingDecisions),
}));

export const recordingsRelations = relations(recordings, ({ one }) => ({
  session: one(sessions, {
    fields: [recordings.sessionId],
    references: [sessions.id],
  }),
}));

export const learnerProfilesRelations = relations(learnerProfiles, ({ one }) => ({
  user: one(users, {
    fields: [learnerProfiles.userId],
    references: [users.id],
  }),
}));

export const learningRecordsRelations = relations(learningRecords, ({ one }) => ({
  user: one(users, {
    fields: [learningRecords.userId],
    references: [users.id],
  }),
  session: one(sessions, {
    fields: [learningRecords.sessionId],
    references: [sessions.id],
  }),
}));

export const coursesRelations = relations(courses, ({ many }) => ({
  stages: many(courseStages),
  userProgress: many(userCourseProgress),
}));

export const courseStagesRelations = relations(courseStages, ({ one }) => ({
  course: one(courses, {
    fields: [courseStages.courseId],
    references: [courses.id],
  }),
}));

export const scenariosRelations = relations(scenarios, ({ many }) => ({
  sessions: many(sessions),
  topics: many(topics),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  scenario: one(scenarios, {
    fields: [topics.scenarioId],
    references: [scenarios.id],
  }),
  topicHistory: many(topicHistory),
}));

export const topicHistoryRelations = relations(topicHistory, ({ one }) => ({
  user: one(users, { fields: [topicHistory.userId], references: [users.id] }),
  topic: one(topics, { fields: [topicHistory.topicId], references: [topics.id] }),
  session: one(sessions, { fields: [topicHistory.sessionId], references: [sessions.id] }),
}));

export const teachingDecisionsRelations = relations(teachingDecisions, ({ one }) => ({
  session: one(sessions, {
    fields: [teachingDecisions.sessionId],
    references: [sessions.id],
  }),
}));

export const userCourseProgressRelations = relations(userCourseProgress, ({ one }) => ({
  user: one(users, {
    fields: [userCourseProgress.userId],
    references: [users.id],
  }),
  course: one(courses, {
    fields: [userCourseProgress.courseId],
    references: [courses.id],
  }),
  currentStage: one(courseStages, {
    fields: [userCourseProgress.currentStageId],
    references: [courseStages.id],
  }),
}));

export const traceRunsRelations = relations(traceRuns, ({ many }) => ({
  nodes: many(traceNodes),
}));

export const traceNodesRelations = relations(traceNodes, ({ one }) => ({
  run: one(traceRuns, {
    fields: [traceNodes.traceRunId],
    references: [traceRuns.id],
  }),
}));
