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
import { db } from "./db/index.js";
import { traceRuns, traceNodes, scenarios } from "./db/schema.js";
import { desc, eq, sql } from "drizzle-orm";
import { loadScenario, createInitialAgenda, type ScenarioConfig } from "./agenda/scenario-loader.js";
import type { AgendaSnapshot, SessionMeta } from "./agents/state.js";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { handlePlacementStart, handlePlacementAnswer, handlePlacementResult } from "./placement/handler.js";
import { getTopWeaknesses } from "./pipeline/kg-updater.js";
import { selectOpeningLine } from "./session/session-init.js";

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
// Test Session Management
// ============================================================================

// POST /test/session — create a new test session with a specific scenario
app.post("/test/session", async (c) => {
  const { scenarioCode, startPhase } = await c.req.json<{ scenarioCode: string; startPhase?: string }>();

  if (!scenarioCode) {
    return c.json({ error: "Missing scenarioCode" }, 400);
  }

  // Load scenario config
  const scenario = await loadScenario(scenarioCode);
  if (!scenario) {
    return c.json({ error: `Scenario "${scenarioCode}" not found` }, 404);
  }

  // Find the starting phase (default to first phase)
  const selectedPhase = startPhase
    ? scenario.teachingPhases.find((p) => p.phase === startPhase)
    : scenario.teachingPhases[0];
  if (!selectedPhase) {
    return c.json({ error: `Phase "${startPhase}" not found in scenario "${scenarioCode}"` }, 404);
  }

  // Phase-specific role, but use topic-based random opening for variety
  const phaseRole = selectedPhase.role || scenario.aiRole;

  // Try topic-based random opening first, fall back to phase's hardcoded line
  const scenarioRow = await db.select().from(scenarios).where(eq(scenarios.code, scenarioCode)).limit(1);
  let openingLine = selectedPhase.openingLine || `Hi! Let's start the ${selectedPhase.phase} phase.`;
  if (scenarioRow.length > 0) {
    try {
      openingLine = await selectOpeningLine(scenarioRow[0].id, {
        cefrLevel: scenario.cefrLevel,
        subScores: { vocabulary: 0, grammar: 0, pronunciation: 0, fluency: 0 },
        knownVocabSample: [], grammarWeaknessList: [], totalSessions: 5, isNewUser: false,
      });
    } catch { /* fallback to phase openingLine */
    }
  }

  // Find the starting phase index
  const startPhaseIndex = startPhase
    ? scenario.teachingPhases.findIndex((p) => p.phase === startPhase)
    : 0;

  // Stop old runner's trace writer (if any)
  testRunner.removeAllListeners("trace-complete");

  // Create new runner with scenario config
  const sessionId = Math.floor(Math.random() * 100000);
  testRunner = new GraphRunner({
    sessionMeta: {
      sessionId,
      userId: 1,
      scenarioId: scenario.code,
      scenarioName: scenario.name,
      aiRole: phaseRole,
      cefrLevel: scenario.cefrLevel,
      sessionPhase: selectedPhase.phase as any,
      startedAt: Date.now(),
    },
    agenda: buildAgendaSnapshot(scenario, selectedPhase),
    scenarioPhases: scenario.teachingPhases.map((p) => ({
      phase: p.phase,
      role: p.role || scenario.aiRole,
      instructions: p.instructions,
      focus: p.focus,
      openingLine: p.openingLine ?? undefined,
    })),
    startPhaseIndex: startPhaseIndex >= 0 ? startPhaseIndex : 0,
  });
  initTraceWriter(testRunner);

  console.log(`\n[test] ━━━ New Session: ${scenario.name} ━━━`);
  console.log(`[test] Phase: ${selectedPhase.phase}`);
  console.log(`[test] AI Role: ${phaseRole}`);
  console.log(`[test] CEFR: ${scenario.cefrLevel}`);
  console.log(`[test] Opening: "${openingLine.slice(0, 80)}..."`);

  return c.json({
    session: {
      sessionId,
      scenario: {
        code: scenario.code,
        name: scenario.name,
        description: scenario.description,
        aiRole: scenario.aiRole,
        cefrLevel: scenario.cefrLevel,
        vocabulary: scenario.vocabulary,
        grammar: scenario.grammar,
      },
      currentPhase: {
        phase: selectedPhase.phase,
        role: phaseRole,
        instructions: selectedPhase.instructions,
        focus: selectedPhase.focus,
      },
      allPhases: scenario.teachingPhases.map((p) => ({
        phase: p.phase,
        role: p.role || scenario.aiRole,
        openingLine: p.openingLine || null,
        instructions: p.instructions,
      })),
      openingLine,
    },
  });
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

  // Try to get a random topic opening line for variety
  let openingLine = "";
  try {
    openingLine = await selectOpeningLine(
      (await db.select().from(scenarios).where(eq(scenarios.code, sc.code)).limit(1))[0]?.id ?? 3,
      { cefrLevel: sc.cefrLevel, subScores: { vocabulary: 0, grammar: 0, pronunciation: 0, fluency: 0 }, knownVocabSample: [], grammarWeaknessList: [], totalSessions: 5, isNewUser: false },
    );
  } catch { /* fallback */ }

  const sessionId = 900 + Math.floor(Math.random() * 100);
  console.log(`[test] New session: ${sc.name} (${sc.cefrLevel}) — "${openingLine.slice(0, 80)}..."`);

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
      activeFocus: { vocabulary: [], grammarPoint: null },
      fatigueIndicator: 0,
      decisions: { difficultyDelta: 0, shouldWrapup: false },
      ledger: { coveredVocabulary: [], coveredGrammar: [] },
    },
  });
}

let testRunner = await createTestRunner();
initTraceWriter(testRunner);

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

// Reset test session — randomizes scenario + topic for variety
app.post("/test/reset", async (c) => {
  testRunner.removeAllListeners("trace-complete");
  testRunner = await createTestRunner();
  initTraceWriter(testRunner);
  console.log(`[test] Session reset — ${testRunner.sessionMeta.scenarioName}`);
  return c.json({
    status: "ok",
    message: "Test session reset",
    scenario: testRunner.sessionMeta.scenarioName,
    phase: testRunner.sessionMeta.sessionPhase,
  });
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

// Print model configuration on startup
const factory = getProviderFactory();
factory.printModelConfig();

const port = Number(process.env.PORT ?? 8787);

console.log(`[mvp-server] Starting Hono server on port ${port}`);

// Create HTTP server via @hono/node-server
const server = serve({
  fetch: app.fetch,
  port,
});

// ASR relay WebSocket — must be registered BEFORE wsManager.init() because
// ws's WebSocketServer calls abortHandshake(socket, 400) for non-matching paths,
// which would destroy the socket before our handler gets a chance to process it.
const asrWss = new WebSocketServer({ noServer: true });

server.on("upgrade", (request, socket, head) => {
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
wsManager.init(server);

console.log(`[mvp-server] ASR relay WebSocket at ws://localhost:${port}/asr-relay`);
console.log(`[mvp-server] Ready at http://localhost:${port}`);
console.log(`[mvp-server] Test page at http://localhost:${port}/test`);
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

export { app };
