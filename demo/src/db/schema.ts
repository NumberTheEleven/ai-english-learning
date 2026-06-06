import {
  pgTable,
  serial,
  varchar,
  integer,
  real,
  text,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── users ────────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  cefrLevel: varchar("cefr_level", { length: 10 }).notNull().default("A1"),
  targetScenario: varchar("target_scenario", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── sessions ─────────────────────────────────────────────────────────────

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    mode: varchar("mode", { length: 20 }).notNull(),
    scenario: varchar("scenario", { length: 50 }).notNull(),
    customScenarioConfig: jsonb("custom_scenario_config"),
    cefrLevel: varchar("cefr_level", { length: 10 }).notNull(),
    durationSeconds: integer("duration_seconds"),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    userIdCreatedIdx: index("sessions_user_id_created_at_idx").on(t.userId, t.createdAt),
  })
);

// ─── recordings ───────────────────────────────────────────────────────────

export const recordings = pgTable(
  "recordings",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .references(() => sessions.id, { onDelete: "cascade" })
      .notNull(),
    audioUrl: text("audio_url"),
    transcriptText: text("transcript_text"),
    durationMs: integer("duration_ms"),
    isModelAudio: boolean("is_model_audio").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    sessionIdIdx: index("recordings_session_id_idx").on(t.sessionId),
  })
);

// ─── pronunciation_scores ─────────────────────────────────────────────────

export const pronunciationScores = pgTable(
  "pronunciation_scores",
  {
    id: serial("id").primaryKey(),
    recordingId: integer("recording_id")
      .references(() => recordings.id, { onDelete: "cascade" })
      .notNull()
      .unique(),
    sessionId: integer("session_id")
      .references(() => sessions.id, { onDelete: "cascade" })
      .notNull(),
    accuracyScore: real("accuracy_score"),
    fluencyScore: real("fluency_score"),
    completenessScore: real("completeness_score"),
    prosodyScore: real("prosody_score"),
    pronScore: real("pron_score"),
    phonemeErrors: jsonb("phoneme_errors"),
    feedbackCn: text("feedback_cn"),
    assessmentMode: varchar("assessment_mode", { length: 20 }).notNull().default("scripted"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    sessionIdIdx: index("pronunciation_scores_session_id_idx").on(t.sessionId),
  })
);

// ─── grammar_errors ───────────────────────────────────────────────────────

export const grammarErrors = pgTable(
  "grammar_errors",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .references(() => sessions.id, { onDelete: "cascade" })
      .notNull(),
    recordingId: integer("recording_id")
      .references(() => recordings.id, { onDelete: "cascade" })
      .notNull(),
    errorType: varchar("error_type", { length: 50 }).notNull(),
    originalText: text("original_text").notNull(),
    correctedText: text("corrected_text").notNull(),
    explanationCn: text("explanation_cn"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    sessionIdIdx: index("grammar_errors_session_id_idx").on(t.sessionId),
  })
);

// ─── learner_profiles ─────────────────────────────────────────────────────

export const learnerProfiles = pgTable("learner_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  knowledgeState: jsonb("knowledge_state").notNull().default({
    known_vocab: [],
    weak_grammar: [],
    facts: {},
  }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── RELATIONS ────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many, one }) => ({
  sessions: many(sessions),
  learnerProfile: one(learnerProfiles, {
    fields: [users.id],
    references: [learnerProfiles.userId],
  }),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
  recordings: many(recordings),
  pronunciationScores: many(pronunciationScores),
  grammarErrors: many(grammarErrors),
}));

export const recordingsRelations = relations(recordings, ({ one, many }) => ({
  session: one(sessions, {
    fields: [recordings.sessionId],
    references: [sessions.id],
  }),
  pronunciationScore: one(pronunciationScores, {
    fields: [recordings.id],
    references: [pronunciationScores.recordingId],
  }),
  grammarErrors: many(grammarErrors),
}));

export const pronunciationScoresRelations = relations(pronunciationScores, ({ one }) => ({
  recording: one(recordings, {
    fields: [pronunciationScores.recordingId],
    references: [recordings.id],
  }),
  session: one(sessions, {
    fields: [pronunciationScores.sessionId],
    references: [sessions.id],
  }),
}));

export const grammarErrorsRelations = relations(grammarErrors, ({ one }) => ({
  session: one(sessions, {
    fields: [grammarErrors.sessionId],
    references: [sessions.id],
  }),
  recording: one(recordings, {
    fields: [grammarErrors.recordingId],
    references: [recordings.id],
  }),
}));

export const learnerProfilesRelations = relations(learnerProfiles, ({ one }) => ({
  user: one(users, {
    fields: [learnerProfiles.userId],
    references: [users.id],
  }),
}));
