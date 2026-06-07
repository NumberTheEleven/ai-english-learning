import dotenv from "dotenv";
dotenv.config();
dotenv.config({ path: ".env.local", override: true });

import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { wsManager } from "./ws/ws-manager.js";
import { getProviderFactory } from "./adapters/factory.js";
import { GraphRunner } from "./agents/graph-runner.js";
import { initTraceWriter } from "./agents/trace-writer.js";
import { initCheckpointer } from "./agents/checkpointer.js";
import { db } from "./db/index.js";
import { traceRuns, traceNodes, scenarios, users, sessions } from "./db/schema.js";
import { desc, eq, sql } from "drizzle-orm";
import { loadScenario, type ScenarioConfig } from "./agenda/scenario-loader.js";
import type { AgendaSnapshot } from "./agents/state.js";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { handlePlacementStart, handlePlacementAnswer, handlePlacementResult } from "./placement/handler.js";
import { getTopWeaknesses } from "./pipeline/kg-updater.js";
import { initSession, selectOpeningLine } from "./session/session-init.js";
import { generateSessionReport } from "./session/session-report.js";
import { sessionPool } from "./session/session-pool.js";


const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = new Hono();

app.use("*", cors());

// Health check
app.get("/health", (c) => c.json({
  status: "ok",
  version: "0.1.0",
  sessions: wsManager.getSessionCount(),
}));

// POST /users/anonymous — create anonymous user with nickname
app.post("/users/anonymous", async (c) => {
  const { name } = await c.req.json<{ name: string }>();
  if (!name?.trim()) {
    return c.json({ error: "Missing name" }, 400);
  }

  const anonymousId = `anon_${crypto.randomUUID().slice(0, 12)}`;

  try {
    const [user] = await db.insert(users).values({
      name: name.trim(),
      anonymousId,
    }).returning({ id: users.id, anonymousId: users.anonymousId, name: users.name });

    console.log(`[users/anonymous] Created user ${user.id} (${anonymousId}) — "${name.trim()}"`);
    return c.json({ userId: user.id, anonymousId: user.anonymousId, name: user.name }, 201);
  } catch (err) {
    console.error("[users/anonymous] Insert error:", err);
    return c.json({ error: "Failed to create user" }, 500);
  }
});

// Serve test page
app.get("/test", (c) => {
  const html = readFileSync(join(__dirname, "../test.html"), "utf-8");
  return c.html(html);
});

// Serve trace visualization page
app.get("/trace", (c) => {
  const html = readFileSync(join(__dirname, "../trace.html"), "utf-8");
  return c.html(html);
});

// Serve user-facing chat page
app.get("/chat", (c) => {
  const html = readFileSync(join(__dirname, "../chat.html"), "utf-8");
  return c.html(html);
});

// GET /trace/runs — query historical trace runs (with optional sessionId filter)
app.get("/trace/runs", async (c) => {
  const limit = Number(c.req.query("limit") ?? 50);
  const sessionIdParam = c.req.query("sessionId");

  try {
    let query = db.select().from(traceRuns).orderBy(desc(traceRuns.createdAt)).limit(limit);

    if (sessionIdParam) {
      const sessionId = Number(sessionIdParam);
      query = db
        .select()
        .from(traceRuns)
        .where(eq(traceRuns.sessionId, sessionId))
        .orderBy(desc(traceRuns.createdAt))
        .limit(limit) as typeof query;
    }

    const runs = await query;
    return c.json({ runs });
  } catch (err) {
    console.error("[trace/runs] Query error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /trace/runs/:id — get a single trace run with all its nodes
app.get("/trace/runs/:id", async (c) => {
  const id = Number(c.req.param("id"));

  try {
    const [run] = await db.select().from(traceRuns).where(eq(traceRuns.id, id));

    if (!run) {
      return c.json({ error: "Trace run not found" }, 404);
    }

    const nodes = await db
      .select()
      .from(traceNodes)
      .where(eq(traceNodes.traceRunId, id));

    return c.json({ run, nodes });
  } catch (err) {
    console.error("[trace/runs/:id] Query error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /trace/sessions — aggregated session list with round stats
app.get("/trace/sessions", async (c) => {
  const limit = Number(c.req.query("limit") ?? 20);
  const sessionIdParam = c.req.query("sessionId");

  try {
    let query = sql`
      SELECT
        tr.session_id,
        COALESCE(sc.name, 'Unknown') AS scenario_name,
        COUNT(*)::int AS round_count,
        SUM(tr.total_duration_ms)::int AS total_duration_ms,
        MIN(tr.created_at) AS first_round_at,
        MAX(tr.created_at) AS last_round_at
      FROM trace_runs tr
      LEFT JOIN sessions s ON s.id = tr.session_id
      LEFT JOIN scenarios sc ON sc.id = s.scenario_id
    `;

    if (sessionIdParam) {
      query = sql`${query} WHERE tr.session_id = ${Number(sessionIdParam)}`;
    }

    query = sql`${query}
      GROUP BY tr.session_id, sc.name
      ORDER BY MAX(tr.created_at) DESC
      LIMIT ${limit}
    `;

    const result = await db.execute(query);

    const sessions = result.rows.map((row: any) => ({
      sessionId: row.session_id,
      scenarioName: row.scenario_name,
      roundCount: row.round_count,
      totalDurationMs: row.total_duration_ms,
      firstRoundAt: row.first_round_at,
      lastRoundAt: row.last_round_at,
    }));

    return c.json({ sessions });
  } catch (err) {
    console.error("[trace/sessions] Query error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// ============================================================================
// Scenario API
// ============================================================================

// GET /scenarios — list all available scenarios
app.get("/scenarios", async (c) => {
  try {
    const rows = await db.select().from(scenarios);
    const list = rows.map((row) => ({
      code: row.code,
      name: row.name,
      description: row.description,
      cefrLevel: row.cefrLevel,
      aiRole: row.aiRole,
      phases: ((row.teachingPhases as any[]) || []).map((p: any) => ({
        phase: p.phase,
        role: p.role || null,
      })),
      vocabularyCount: ((row.vocabulary as any[]) || []).length,
      grammarCount: ((row.grammar as any[]) || []).length,
    }));
    return c.json({ scenarios: list });
  } catch (err) {
    console.error("[scenarios] Query error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// ============================================================================
// Session API (R-131, R-132)
// ============================================================================

// POST /sessions — create a new conversation session
app.post("/sessions", async (c) => {
  const { userId, scenarioCode } = await c.req.json<{ userId: number; scenarioCode: string }>();

  if (!userId || !scenarioCode) {
    return c.json({ error: "Missing userId or scenarioCode" }, 400);
  }

  // Verify user exists
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  try {
    // initSession handles: scenario loading, DB session insert, topic opening line
    const result = await initSession({
      userId,
      scenarioCode,
      cefrLevel: user.cefrLevel ?? "B1",
    });

    // Create SessionHandle in pool using the initSession result
    sessionPool.create(result.sessionId, {
      sessionMeta: result.sessionMeta,
      agenda: result.agenda,
    }, {
      userId,
      scenarioId: scenarioCode,
      scenarioName: result.sessionMeta.scenarioName,
      cefrLevel: result.sessionMeta.cefrLevel,
      aiRole: result.sessionMeta.aiRole,
      createdAt: Date.now(),
    });

    console.log(`[sessions] Created session ${result.sessionId} for user ${userId} (${scenarioCode})`);

    return c.json({
      sessionId: result.sessionId,
      scenario: {
        code: scenarioCode,
        name: result.sessionMeta.scenarioName,
        aiRole: result.sessionMeta.aiRole,
        cefrLevel: result.sessionMeta.cefrLevel,
      },
      openingLine: result.openingLine,
    }, 201);
  } catch (err) {
    console.error("[sessions] Creation error:", err);
    return c.json({ error: "Failed to create session" }, 500);
  }
});

// POST /sessions/:id/text — inject text directly into a session's pipeline
app.post("/sessions/:id/text", async (c) => {
  const sessionId = Number(c.req.param("id"));
  const { userId, text, enrichedTranscript, audioBase64 } = await c.req.json<{ userId?: number; text?: string; enrichedTranscript?: any; audioBase64?: string }>();

  if (!text?.trim() && !enrichedTranscript) {
    return c.json({ error: "Missing text or enrichedTranscript" }, 400);
  }

  const handle = sessionPool.get(sessionId);
  if (!handle) {
    return c.json({ error: "Session not found" }, 404);
  }

  // Verify caller owns this session
  if (userId == null || handle.meta.userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  console.log(`\n[sessions/${sessionId}] ━━━ Round ${handle.graphRunner.currentRound + 1} ━━━`);
  console.log(`[sessions/${sessionId}] User: "${text || enrichedTranscript?.text}"`);

  let audioBuffer: Buffer | undefined;
  if (audioBase64) {
    audioBuffer = Buffer.from(audioBase64, "base64");
  }

  let kgWeaknesses: Array<{ nodeType: string; nodeKey: string; priority: number; halfLifeHours: number }> = [];
  try {
    kgWeaknesses = await getTopWeaknesses(handle.meta.userId, 5);
  } catch { /* non-critical */ }

  const startTime = Date.now();
  const result = await handle.graphRunner.run(enrichedTranscript || text, audioBuffer, kgWeaknesses);
  const duration = Date.now() - startTime;

  console.log(`[sessions/${sessionId}] AI (${duration}ms): "${result.aiResponse.slice(0, 80)}..."`);

  return c.json({
    response: result.aiResponse,
    corrections: result.corrections,
    trace: result.trace,
    round: handle.graphRunner.currentRound,
    duration_ms: duration,
    error: result.error,
    enrichedTranscript: result.finalState?.enrichedTranscript ?? null,
  });
});

// ============================================================================
// Test Session Management
// ============================================================================

// POST /test/session — create a new test session with a specific scenario
app.post("/test/session", async (c) => {
  try {
    const { scenarioCode, cefr } = await c.req.json<{ scenarioCode: string; cefr?: string }>();

    if (!scenarioCode) {
      return c.json({ error: "Missing scenarioCode" }, 400);
    }

    // Load scenario config
    const scenario = await loadScenario(scenarioCode);
    if (!scenario) {
      return c.json({ error: `Scenario "${scenarioCode}" not found` }, 404);
    }

    // Use first phase for context (role, opening line, focus)
    const contextPhase = scenario.teachingPhases[0];
    const phaseRole = contextPhase?.role || scenario.aiRole;
    const effectiveCefr = cefr || scenario.cefrLevel;

    // Create session record in DB
    const scenarioRow = await db.select().from(scenarios).where(eq(scenarios.code, scenarioCode)).limit(1);
    const scenarioDbId = scenarioRow[0]?.id ?? 1;

    // Ensure user #1 exists for test sessions
    const [existingUser] = await db.select().from(users).where(eq(users.id, 1)).limit(1);
    let testUserId = 1;
    if (!existingUser) {
      try {
        const [anonUser] = await db.insert(users).values({
          id: 1,
          name: "Test User",
          anonymousId: "test-user-001",
        }).returning({ id: users.id });
        testUserId = anonUser.id;
      } catch (insertErr) {
        console.warn("[test/session] Could not create test user:", (insertErr as Error).message);
        // Fall back to any existing user
        const [anyUser] = await db.select().from(users).limit(1);
        if (!anyUser) throw new Error("No users in database — please seed the database first");
        testUserId = anyUser.id;
      }
    }

    const [dbSession] = await db.insert(sessions).values({
      userId: testUserId,
      scenarioId: scenarioDbId,
      phase: "core",
      roundIndex: 0,
    }).returning({ id: sessions.id });

    const sessionId = dbSession.id;

    console.log(`[test/session] DB session created: id=${sessionId}`);

    // Get topic-based opening line
    let openingLine = contextPhase?.openingLine || `Hi! Let's practice some English.`;
    try {
      openingLine = await selectOpeningLine(scenarioDbId, {
        cefrLevel: effectiveCefr,
        subScores: { vocabulary: 0, grammar: 0, pronunciation: 0, fluency: 0 },
        knownVocabSample: [], grammarWeaknessList: [], totalSessions: 5, isNewUser: false,
      });
    } catch { /* fallback to phase openingLine */ }

    // Stop old runner's trace writer (if any)
    testRunner.removeAllListeners("trace-complete");

    // Reset conversation history for new session
    testConversationHistory = [];
    testAgendaLedger = { coveredVocabulary: [], coveredGrammar: [] };

    // Create new runner — CEFR level from user selection, sessionPhase defaults to "core"
    testRunner = new GraphRunner({
      sessionMeta: {
        sessionId,
        userId: testUserId,
        scenarioId: scenario.code,
        scenarioName: scenario.name,
        aiRole: phaseRole,
        cefrLevel: effectiveCefr,
        sessionPhase: "core",
        startedAt: Date.now(),
      },
      agenda: buildAgendaSnapshot(scenario, contextPhase || scenario.teachingPhases[0]),
    });
    initTraceWriter(testRunner);

    console.log(`\n[test] ━━━ New Session: ${scenario.name} ━━━`);
    console.log(`[test] Session ID: ${sessionId} (DB persisted)`);
    console.log(`[test] AI Role: ${phaseRole}`);
    console.log(`[test] CEFR: ${effectiveCefr}${cefr ? ' (user-selected)' : ' (scenario default)'}`);
    console.log(`[test] Opening: "${openingLine.slice(0, 80)}..."`);

    return c.json({
      session: {
        sessionId,
        scenario: {
          code: scenario.code,
          name: scenario.name,
          description: scenario.description,
          cefrLevel: effectiveCefr,
          vocabulary: scenario.vocabulary,
          grammar: scenario.grammar,
        },
        aiRole: phaseRole,
        focus: contextPhase?.focus || [],
        openingLine,
      },
    });
  } catch (err) {
    console.error("[test/session] Error:", err);
    return c.json({ error: (err as Error).message || "Internal server error" }, 500);
  }
});

/** Build an AgendaSnapshot from a ScenarioConfig (for test sessions) */
function buildAgendaSnapshot(scenario: ScenarioConfig, startPhase: ScenarioConfig["teachingPhases"][0]): AgendaSnapshot {
  // Pick vocabulary relevant to this phase's focus
  const phaseVocab = startPhase.focus.filter((f) =>
    scenario.vocabulary.some((v) => v.toLowerCase() === f.toLowerCase() || f.toLowerCase().includes(v.toLowerCase())),
  );
  const activeVocab = phaseVocab.length > 0 ? phaseVocab.slice(0, 3) : scenario.vocabulary.slice(0, 3);

  return {
    currentPhase: startPhase.phase,
    phaseProgress: 0,
    activeFocus: {
      vocabulary: activeVocab,
      grammarPoint: scenario.grammar.length > 0 ? scenario.grammar[0] : null,
      functionGoal: startPhase.instructions,
    },
    fatigueIndicator: 0,
    decisions: {
      difficultyDelta: 0,
      shouldWrapup: false,
    },
    ledger: {
      coveredVocabulary: [],
      coveredGrammar: [],
    },
  };
}

// (dashscope-key endpoint removed — ASR auth is now handled server-side via /asr-relay)

// Test endpoint: inject text directly into pipeline (bypass ASR)

// Scenario pool for test page — picked randomly on reset
const TEST_SCENARIOS: Array<{
  code: string; name: string; aiRole: string; cefrLevel: string;
}> = [
  { code: "daily-english", name: "Daily Conversation", aiRole: "Friendly conversation partner", cefrLevel: "B1" },
  { code: "travel", name: "Travel English", aiRole: "Helpful local guide", cefrLevel: "A2" },
  { code: "business", name: "Business English", aiRole: "Business colleague", cefrLevel: "B2" },
  { code: "interview", name: "Job Interview", aiRole: "Interviewer", cefrLevel: "B2" },
  { code: "ielts-part2", name: "IELTS Speaking", aiRole: "IELTS examiner", cefrLevel: "B2" },
];

async function createTestRunner() {
  const sc = TEST_SCENARIOS[Math.floor(Math.random() * TEST_SCENARIOS.length)];

  // Create session record in DB
  const scenarioRow = await db.select().from(scenarios).where(eq(scenarios.code, sc.code)).limit(1);
  const scenarioDbId = scenarioRow[0]?.id ?? 1;

  const [dbSession] = await db.insert(sessions).values({
    userId: 1,
    scenarioId: scenarioDbId,
    phase: "warmup",
    roundIndex: 0,
  }).returning({ id: sessions.id });

  const sessionId = dbSession.id;

  // Try to get a random topic opening line for variety
  let openingLine = "";
  try {
    openingLine = await selectOpeningLine(
      scenarioDbId,
      { cefrLevel: sc.cefrLevel, subScores: { vocabulary: 0, grammar: 0, pronunciation: 0, fluency: 0 }, knownVocabSample: [], grammarWeaknessList: [], totalSessions: 5, isNewUser: false },
    );
  } catch { /* fallback */ }

  console.log(`[test] New session ${sessionId}: ${sc.name} (${sc.cefrLevel}) — "${openingLine.slice(0, 80)}..."`);

  return new GraphRunner({
    sessionMeta: {
      sessionId,
      userId: 1,
      scenarioId: sc.code,
      scenarioName: sc.name,
      aiRole: sc.aiRole,
      cefrLevel: sc.cefrLevel,
      sessionPhase: "warmup",
      startedAt: Date.now(),
    },
    agenda: {
      currentPhase: "warmup",
      phaseProgress: 0,
      activeFocus: { vocabulary: [], grammarPoint: null, functionGoal: null },
      fatigueIndicator: 0,
      decisions: { difficultyDelta: 0, shouldWrapup: false },
      ledger: { coveredVocabulary: [], coveredGrammar: [] },
    },
  });
}

let testRunner: GraphRunner;
try {
  testRunner = await createTestRunner();
  initTraceWriter(testRunner);
} catch (err) {
  console.warn("[test] Failed to create initial test runner (DB may not have user 1):", (err as Error).message);
  // Create a fallback runner that doesn't touch DB
  testRunner = new GraphRunner({
    sessionMeta: {
      sessionId: 999, userId: 0,
      scenarioId: "daily-english", scenarioName: "Daily Conversation",
      aiRole: "Friendly conversation partner", cefrLevel: "B1",
      sessionPhase: "warmup", startedAt: Date.now(),
    },
    agenda: {
      currentPhase: "warmup", phaseProgress: 0,
      activeFocus: { vocabulary: [], grammarPoint: null, functionGoal: null },
      fatigueIndicator: 0, decisions: { difficultyDelta: 0, shouldWrapup: false },
      ledger: { coveredVocabulary: [], coveredGrammar: [] },
    },
  });
}
let testConversationHistory: Array<{ role: string; text: string; timestamp: number; corrections?: any[]; pronunciationScores?: any }> = [];
let testAgendaLedger: { coveredVocabulary: string[]; coveredGrammar: string[] } = { coveredVocabulary: [], coveredGrammar: [] };

app.post("/test/text", async (c) => {
  const { text, enrichedTranscript, audioBase64 } = await c.req.json<{ text?: string; enrichedTranscript?: any; audioBase64?: string }>();

  if (!text?.trim() && !enrichedTranscript) {
    return c.json({ error: "Missing text or enrichedTranscript" }, 400);
  }

  console.log(`\n[test] ━━━ Round ${testRunner.currentRound + 1} ━━━`);
  console.log(`[test] User: "${text || enrichedTranscript?.text}"`);
  if (audioBase64) {
    console.log(`[test] Audio: ${(audioBase64.length / 1024).toFixed(1)} KB base64 WAV`);
  }

  // Decode audio buffer for pronunciation evaluation
  let audioBuffer: Buffer | undefined;
  if (audioBase64) {
    audioBuffer = Buffer.from(audioBase64, 'base64');
  }

  // Fetch KG weaknesses for this user to inject into teaching context
  let kgWeaknesses: Array<{ nodeType: string; nodeKey: string; priority: number; halfLifeHours: number }> = [];
  try {
    kgWeaknesses = await getTopWeaknesses(1, 5); // userId=1 for test
  } catch (err) {
    // Non-critical — continue without KG context
  }

  const startTime = Date.now();
  const result = await testRunner.run(enrichedTranscript || text, audioBuffer, kgWeaknesses);
  const duration = Date.now() - startTime;

  console.log(`[test] AI (${duration}ms): "${result.aiResponse}"`);
  if (result.corrections.length > 0) {
    console.log(`[test] Corrections:`, result.corrections);
  }
  if (result.error) {
    console.warn(`[test] Warning: ${result.error}`);
  }

  // Accumulate conversation history for session report
  const ts = Date.now();
  testConversationHistory.push(
    { role: "user", text: text || enrichedTranscript?.text || "", timestamp: ts, corrections: result.corrections },
    { role: "assistant", text: result.aiResponse, timestamp: ts, corrections: [] },
  );

  return c.json({
    response: result.aiResponse,
    corrections: result.corrections,
    trace: result.trace,
    round: testRunner.currentRound,
    duration_ms: duration,
    error: result.error,
    enrichedTranscript: result.finalState?.enrichedTranscript ?? null,
  });
});

// Reset test session — generates report for old session, then randomizes scenario + topic
app.post("/test/reset", async (c) => {
  const oldSessionId = testRunner.sessionMeta.sessionId;
  const oldConversationHistory = testConversationHistory;

  testRunner.removeAllListeners("trace-complete");
  testRunner = await createTestRunner();
  testConversationHistory = [];
  testAgendaLedger = { coveredVocabulary: [], coveredGrammar: [] };
  initTraceWriter(testRunner);
  console.log(`[test] Session reset — ${testRunner.sessionMeta.scenarioName}`);

  // Generate report for the previous session (fire-and-forget)
  if (oldConversationHistory.length > 0) {
    generateSessionReport(oldSessionId, oldConversationHistory as any, testAgendaLedger)
      .then((report) => console.log(`[test] Report generated for session ${oldSessionId}: ${report.totalRounds} rounds`))
      .catch((err) => console.warn(`[test] Report generation failed for session ${oldSessionId}:`, (err as Error).message));
  }

  return c.json({
    status: "ok",
    message: "Test session reset",
    scenario: testRunner.sessionMeta.scenarioName,
    phase: testRunner.sessionMeta.sessionPhase,
    previousSessionId: oldSessionId,
    reportGenerated: oldConversationHistory.length > 0,
  });
});

// POST /test/report — generate and return learning report for current test session
app.post("/test/report", async (c) => {
  const sessionId = testRunner.sessionMeta.sessionId;
  const history = testConversationHistory;

  if (history.length === 0) {
    return c.json({ error: "No conversation data to generate report from" }, 400);
  }

  let report;
  try {
    report = await generateSessionReport(sessionId, history as any, testAgendaLedger);
    console.log(`[test/report] Report generated for session ${sessionId}: ${report.totalRounds} rounds`);
  } catch (err) {
    console.warn(`[test/report] Report generation failed for session ${sessionId}:`, (err as Error).message);
    // Generate a lightweight report even on failure
    report = {
      sessionId,
      totalRounds: history.filter(t => t.role === "user").length,
      durationMinutes: 0,
      pronunciationSummary: { avgOverall: 0, avgAccuracy: 0, avgFluency: 0, avgProsody: 0 },
      grammarSummary: { totalErrors: 0, errorDensity: 0, topErrors: [] },
      teachingCoverage: { vocabularyCovered: [], grammarCovered: [] },
      suggestions: ["Keep practicing! Regular conversation helps build fluency."],
    };
  }

  return c.json({ report });
});

// ============================================================================
// Placement Test API (T-1120)
// ============================================================================

// POST /placement/start — start a new adaptive placement test
app.post("/placement/start", (c) => {
  try {
    const result = handlePlacementStart();
    return c.json(result, 201);
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// POST /placement/answer — submit an answer and get next question or final result
app.post("/placement/answer", async (c) => {
  try {
    const body = await c.req.json<{ sessionId: number; text: string }>();
    if (!body.text?.trim()) {
      return c.json({ error: "Missing text" }, 400);
    }
    const result = handlePlacementAnswer(body);
    return c.json(result);
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500);
  }
});

// GET /placement/result/:sessionId — get final ability score for a placement session
app.get("/placement/result/:sessionId", (c) => {
  const sessionId = Number(c.req.param("sessionId"));
  const result = handlePlacementResult(sessionId);
  if (!result) {
    return c.json({ error: "Placement session not found" }, 404);
  }
  return c.json(result);
});

// Trace demo: run 3 preset test cases with fresh runner, return full trace data
app.post("/test/trace-demo", async (c) => {
  const testCases = [
    { label: "Grammar errors", text: "I goed to the store yesterday and buyed some foods" },
    { label: "Simple expression", text: "I think this movie is very very good, I like it so much" },
    { label: "Code switch", text: "I want to travel to 北京 next month, do you have any suggestions?" },
  ];

  const results: Array<{
    label: string;
    userText: string;
    aiResponse: string;
    trace: any[];
    duration_ms: number;
  }> = [];

  // Fresh runner per run to isolate each test case
  for (const tc of testCases) {
    const runner = new GraphRunner({
      sessionMeta: {
        sessionId: Math.floor(Math.random() * 100000),
        userId: 1,
        scenarioId: "daily-english",
        scenarioName: "Daily Conversation",
        aiRole: "Friendly conversation partner",
        cefrLevel: "B1",
        sessionPhase: "core",
        startedAt: Date.now(),
      },
      agenda: {
        currentPhase: "core",
        phaseProgress: 0,
        activeFocus: { vocabulary: [], grammarPoint: null, functionGoal: null },
        fatigueIndicator: 0,
        decisions: { difficultyDelta: 0, shouldWrapup: false },
        ledger: { coveredVocabulary: [], coveredGrammar: [] },
      },
    });
    initTraceWriter(runner);

    console.log(`\n[trace-demo] ━━━ ${tc.label} ━━━`);
    console.log(`[trace-demo] User: "${tc.text}"`);

    const startTime = Date.now();
    const result = await runner.run(tc.text);
    const duration = Date.now() - startTime;

    console.log(`[trace-demo] AI (${duration}ms): "${result.aiResponse.slice(0, 80)}..."`);

    results.push({
      label: tc.label,
      userText: tc.text,
      aiResponse: result.aiResponse,
      trace: result.trace,
      duration_ms: duration,
    });
  }

  return c.json({ runs: results });
});

// TTS endpoint: synthesize text to MP3 audio
app.post("/test/tts", async (c) => {
  const { text } = await c.req.json<{ text: string }>();
  if (!text?.trim()) {
    return c.json({ error: "Missing text" }, 400);
  }

  const factory = getProviderFactory();
  const tts = factory.getTTS();

  try {
    const startTime = Date.now();
    const audioBuffer = await tts.synthesize(text, {
      voice: "en-US-AriaNeural",
      sampleRate: 24000,
      format: "mp3",
    });
    const duration = Date.now() - startTime;

    console.log(`[test/tts] Synthesized ${audioBuffer.length} bytes in ${duration}ms`);

    return c.body(audioBuffer, 200, {
      "Content-Type": "audio/mpeg",
      "X-TTS-Duration-Ms": String(duration),
    });
  } catch (err) {
    console.error("[test/tts] Error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// Translate endpoint: English → Chinese translation + keyword extraction via DeepSeek
app.post("/test/translate", async (c) => {
  const { text, cefrLevel } = await c.req.json<{ text: string; cefrLevel?: string }>();
  if (!text?.trim()) {
    return c.json({ error: "Missing text" }, 400);
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return c.json({ error: "DeepSeek API key not configured" }, 500);
  }

  const level = cefrLevel || "B1";

  try {
    const startTime = Date.now();
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        temperature: 0.3,
        max_tokens: 1024,
        messages: [
          {
            role: "system",
            content: `You are a translation assistant for English learners at CEFR ${level} level. Translate the given English sentence to natural Chinese. Also extract 3-5 key vocabulary words or phrases from the English text and provide their Chinese meanings. Return ONLY valid JSON, no markdown:

{
  "translation": "natural Chinese translation",
  "keywords": [
    { "word": "english word or phrase", "meaning": "Chinese meaning" }
  ]
}`,
          },
          { role: "user", content: text },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[test/translate] DeepSeek API error (${res.status}):`, errText);
      return c.json({ error: `Translation API error: ${res.status}` }, 502);
    }

    const data = await res.json() as any;
    const content = data.choices?.[0]?.message?.content;
    const parsed = JSON.parse(content);
    const duration = Date.now() - startTime;

    console.log(`[test/translate] Translated in ${duration}ms: "${text.slice(0, 50)}..."`);

    return c.json({
      translation: parsed.translation,
      keywords: parsed.keywords,
      duration_ms: duration,
    });
  } catch (err) {
    console.error("[test/translate] Error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// Polish endpoint: rewrite English sentence based on Chinese intent while preserving structure
app.post("/test/polish", async (c) => {
  const { originalText, chineseIntent, cefrLevel } = await c.req.json<{ originalText: string; chineseIntent: string; cefrLevel?: string }>();
  if (!originalText?.trim() || !chineseIntent?.trim()) {
    return c.json({ error: "Missing originalText or chineseIntent" }, 400);
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return c.json({ error: "DeepSeek API key not configured" }, 500);
  }

  const level = cefrLevel || "B1";

  try {
    const startTime = Date.now();
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        temperature: 0.3,
        max_tokens: 512,
        messages: [
          {
            role: "system",
            content: `You are a writing coach for English learners at CEFR ${level} level. The student said a sentence but it doesn't fully express what they meant. Rewrite ONLY the specific words/phrases that don't match their intent. Keep the original sentence structure, word order, and all other words exactly as-is. Return ONLY the rewritten sentence, no explanation.`,
          },
          {
            role: "user",
            content: `Original sentence: "${originalText}"\nWhat I actually wanted to say (Chinese): ${chineseIntent}\n\nRewrite only the wrong parts while keeping the sentence structure:`,
          },
        ],
        max_tokens: 512,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[test/polish] DeepSeek API error (${res.status}):`, errText);
      return c.json({ error: `Polish API error: ${res.status}` }, 502);
    }

    const data = await res.json() as any;
    const polishedText = data.choices?.[0]?.message?.content?.trim();
    const duration = Date.now() - startTime;

    console.log(`[test/polish] Polished in ${duration}ms: "${originalText.slice(0, 50)}..." → "${polishedText?.slice(0, 50)}..."`);

    return c.json({ polishedText, duration_ms: duration });
  } catch (err) {
    console.error("[test/polish] Error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// CN→EN endpoint: translate Chinese to natural English (no reference text)
app.post("/test/cn2en", async (c) => {
  const { chineseText, cefrLevel } = await c.req.json<{ chineseText: string; cefrLevel?: string }>();
  if (!chineseText?.trim()) {
    return c.json({ error: "Missing chineseText" }, 400);
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return c.json({ error: "DeepSeek API key not configured" }, 500);
  }

  const level = cefrLevel || "B1";

  try {
    const startTime = Date.now();
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        temperature: 0.3,
        max_tokens: 512,
        messages: [
          {
            role: "system",
            content: `Translate the given Chinese text to natural spoken English at CEFR ${level} level. Return ONLY the English translation, no explanation.`,
          },
          { role: "user", content: chineseText },
        ],
        max_tokens: 512,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[test/cn2en] DeepSeek API error (${res.status}):`, errText);
      return c.json({ error: `Translation API error: ${res.status}` }, 502);
    }

    const data = await res.json() as any;
    const englishText = data.choices?.[0]?.message?.content?.trim();
    const duration = Date.now() - startTime;

    console.log(`[test/cn2en] Translated in ${duration}ms: "${chineseText.slice(0, 30)}..." → "${englishText?.slice(0, 50)}..."`);

    return c.json({ englishText, duration_ms: duration });
  } catch (err) {
    console.error("[test/cn2en] Error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// Suggest endpoint: generate reply suggestions based on conversation context
app.post("/test/suggest", async (c) => {
  const { context, cefrLevel } = await c.req.json<{ context: Array<{ role: string; text: string }>; cefrLevel?: string }>();
  if (!context?.length) {
    return c.json({ error: "Missing context" }, 400);
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return c.json({ error: "DeepSeek API key not configured" }, 500);
  }

  const level = cefrLevel || "B1";

  try {
    const startTime = Date.now();
    const contextLines = context.map(m => `${m.role === "assistant" ? "AI" : "Student"}: ${m.text}`).join("\n");

    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content: `You are a conversation coach for English learners at CEFR ${level} level. Based on the conversation context, suggest 2-3 natural English replies the student could use. Keep suggestions simple and natural. Return ONLY valid JSON, no markdown:\n\n{\n  "suggestions": ["reply 1", "reply 2", "reply 3"]\n}`,
          },
          { role: "user", content: `Conversation context:\n${contextLines}\n\nSuggest 2-3 replies:` },
        ],
        max_tokens: 512,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[test/suggest] DeepSeek API error (${res.status}):`, errText);
      return c.json({ error: `Suggest API error: ${res.status}` }, 502);
    }

    const data = await res.json() as any;
    const content = data.choices?.[0]?.message?.content;
    const parsed = JSON.parse(content);
    const duration = Date.now() - startTime;

    console.log(`[test/suggest] Generated ${parsed.suggestions?.length || 0} suggestions in ${duration}ms`);

    return c.json({ suggestions: parsed.suggestions || [], duration_ms: duration });
  } catch (err) {
    console.error("[test/suggest] Error:", err);
    return c.json({ error: (err as Error).message }, 500);
  }
});

// Guard against double-evaluation: tsx ESM loader may re-execute this module,
// causing EADDRINUSE when the second evaluation tries to bind the same port.
const STARTUP_GUARD = Symbol.for("mvp-server.started");
if (!(globalThis as any)[STARTUP_GUARD]) {
  (globalThis as any)[STARTUP_GUARD] = true;
  await startServer();

async function startServer() {
  // Print model configuration on startup
  const factory = getProviderFactory();
  factory.printModelConfig();

  // Initialize PostgreSQL checkpointer for LangGraph state persistence
  await initCheckpointer();

  const port = Number(process.env.PORT ?? 8787);

  console.log(`[mvp-server] Starting Hono server on port ${port}`);

  const httpServer = serve({
    fetch: app.fetch,
    port,
    hostname: "0.0.0.0",
  });

// ASR relay WebSocket — must be registered BEFORE wsManager.init() because
// ws's WebSocketServer calls abortHandshake(socket, 400) for non-matching paths,
// which would destroy the socket before our handler gets a chance to process it.
const asrWss = new WebSocketServer({ noServer: true });

httpServer.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url || "/", `http://localhost:${port}`);
  if (url.pathname !== "/asr-relay") return;

  // Validate origin to prevent cross-origin WebSocket hijacking
  const origin = request.headers.origin;
  const allowedOrigins = [
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
    process.env.CLIENT_ORIGIN,
  ].filter(Boolean) as string[];
  if (origin && !allowedOrigins.some((allowed) => origin.startsWith(allowed))) {
    console.warn(`[asr-relay] Rejected connection from origin: ${origin}`);
    socket.destroy();
    return;
  }

  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    socket.destroy();
    return;
  }

  // Accept browser WebSocket synchronously first — wsManager's WSS will
  // destroy the socket for non-/ws paths if we don't grab it immediately.
  asrWss.handleUpgrade(request, socket, head, (browserWs) => {
    console.log("[asr-relay] Browser connected, opening DashScope...");

    const dashWs = new WebSocket("wss://dashscope.aliyuncs.com/api-ws/v1/inference", {
      headers: { Authorization: `Bearer ${apiKey}` },
      perMessageDeflate: false,
    });

    // Buffer browser messages until DashScope is ready.
    // ws library server-side always gives Buffer in message event,
    // so we must convert text frames back to strings for DashScope.
    const pending: Array<string | Buffer> = [];
    let dashReady = false;

    dashWs.on("open", () => {
      console.log("[asr-relay] DashScope ready");
      dashReady = true;
      for (const msg of pending) dashWs.send(msg);
      pending.length = 0;
    });

    dashWs.on("message", (data) => {
      if (browserWs.readyState === WebSocket.OPEN) browserWs.send(data.toString());
    });

    dashWs.on("error", (err) => {
      console.error("[asr-relay] DashScope error:", err.message);
      if (browserWs.readyState === WebSocket.OPEN) {
        browserWs.send(JSON.stringify({ header: { event: "task-failed", error_message: err.message } }));
      }
    });

    dashWs.on("close", (code) => {
      console.log(`[asr-relay] DashScope closed: ${code}`);
      if (browserWs.readyState === WebSocket.OPEN) browserWs.close();
    });

    browserWs.on("message", (data, isBinary) => {
      // ws server-side gives Buffer for both text and binary frames.
      // Convert text frames to strings so DashScope receives JSON as text.
      const payload = isBinary ? data : data.toString();
      if (dashReady) {
        dashWs.send(payload);
      } else {
        pending.push(payload);
      }
    });

    browserWs.on("close", () => {
      if (dashWs.readyState === WebSocket.OPEN) dashWs.close();
    });

    browserWs.on("error", (err) => {
      console.error("[asr-relay] Browser WS error:", err.message);
      if (dashWs.readyState === WebSocket.OPEN) dashWs.close();
    });

    const dashTimeout = setTimeout(() => {
      if (!dashReady) {
        console.error("[asr-relay] DashScope connection timeout");
        dashWs.close();
        browserWs.close();
      }
    }, 10000);
    dashWs.on("open", () => clearTimeout(dashTimeout));
  });

  // Prevent wsManager's WSS from corrupting this already-upgraded socket.
  // Its upgrade handler fires after ours and calls abortHandshake(socket, 400)
  // for non-/ws paths, which would write HTTP garbage into the WebSocket stream.
  const origWrite = socket.write.bind(socket);
  const origEnd = socket.end.bind(socket);
  const origDestroy = socket.destroy.bind(socket);
  socket.write = () => true;
  socket.end = () => socket;
  socket.destroy = () => socket;
  process.nextTick(() => {
    socket.write = origWrite;
    socket.end = origEnd;
    socket.destroy = origDestroy;
  });
});

// Attach WebSocket server (registered AFTER asr-relay so our handler fires first)
wsManager.init(httpServer);

console.log(`[mvp-server] ASR relay WebSocket at ws://localhost:${port}/asr-relay`);
console.log(`[mvp-server] Ready at http://localhost:${port}`);
console.log(`[mvp-server] Test page at http://localhost:${port}/test`);
console.log(`[mvp-server] Chat page at http://localhost:${port}/chat`);
console.log(`[mvp-server] Trace page at http://localhost:${port}/trace`);
console.log(`[mvp-server] WebSocket at ws://localhost:${port}/ws`);

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n[mvp-server] Shutting down...");
  await wsManager.shutdown();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n[mvp-server] Shutting down...");
  await wsManager.shutdown();
  process.exit(0);
});

} // startServer()
} // close STARTUP_GUARD block

export { app };
