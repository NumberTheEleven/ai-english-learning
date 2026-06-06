# Solution Blueprint — Pipeline Trace

> Generated: 2026-06-06
> Source: /devflow:blueprint
> Requirements: mvp-devflow/requirements.md (R-040 ~ R-053)

---

## 1. Business Process Flowchart

```mermaid
flowchart TD
    subgraph 用户操作
        U1[用户输入英文文本] --> U2[点击发送]
        U3[打开 Trace 页面] --> U4[查看历史轮次列表]
        U4 --> U5[点击某轮查看详情]
        U5 --> U6[查看瀑布图 + 节点详情]
    end

    subgraph 服务端管线
        U2 --> S1[接收文本]
        S1 --> S2[并行执行评估器]
        S2 --> S3[教学引擎决策]
        S3 --> S4[Prompt 组装]
        S4 --> S5[对话导师生成回复]
        S5 --> S6[安全守卫检查]
        S6 --> S7[返回 AI 回复 + Trace 数据]
    end

    subgraph 异步存储
        S7 -.->|EventEmitter 触发| E1[trace-complete 事件]
        E1 -.-> E2[写入 trace_runs 表]
        E1 -.-> E3[写入 trace_nodes 表]
        E2 -.-> E4[写入成功/失败仅日志]
        E3 -.-> E4
    end

    subgraph 前端展示
        S7 --> F1[显示 AI 回复气泡]
        F1 --> F2[底部 Trace 面板]
        F2 --> F3{用户点击展开?}
        F3 -->|是| F4[显示 6 节点卡片]
        F4 --> F5[展开节点看 Input/Output]
        F3 -->|瀑布图| F6[Gantt 时间线]
        F6 --> F7[节点色条 + 依赖箭头]
    end

    subgraph 历史查询
        U3 --> H1[GET /trace/runs]
        H1 --> H2[从数据库读取历史]
        H2 --> U4
        U5 --> H3[GET /trace/runs/:id]
        H3 --> U6
    end
```

---

## 2. Spec Boundaries

### In Scope
- Trace 面板嵌入 `/test` 页面（每条 AI 回复下方可展开）
- Gantt 瀑布图（SVG 实现，含并行节点 + 依赖箭头）
- trace_runs + trace_nodes 两张新表
- EventEmitter fire-and-forget 异步写入
- `/trace` 页面升级为历史回放 + 实时运行
- 历史查询 REST API（GET /trace/runs, GET /trace/runs/:id）

### Out of Scope
- 不接入真实 WebSocket 会话的 trace（仅 /test 文本注入路径）
- 不做 trace 数据的统计分析/聚合报表
- 不接入 TTS/ASR 节点的 trace（无音频时跳过）
- 不做 trace 数据的导出/分享功能
- 不引入第三方图表库（纯 CSS/SVG）
- 不做 trace 数据自动清理/归档

### Technical Standards
- DB schema 使用 Drizzle ORM，与现有 10 张表风格一致
- 异步写入使用 Node.js 原生 EventEmitter，不引入 Bull/Redis 等队列
- 瀑布图使用纯 SVG 渲染，无第三方图表库
- 前端保持单文件 HTML + 内联 CSS/JS 模式（无框架）

---

## 3. Architecture

### 3.1 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        /test 页面                            │
│  ┌──────────────┐   ┌──────────────┐   ┌────────────────┐  │
│  │ 用户输入文本  │──→│ POST /test/text│──→│ AI 回复 + trace│  │
│  └──────────────┘   └──────┬───────┘   └───────┬────────┘  │
│                            │                    │            │
│                            │          ┌─────────▼──────────┐ │
│                            │          │  Trace 面板 (展开)  │ │
│                            │          │  ├─ 节点卡片列表    │ │
│                            │          │  └─ Gantt 瀑布图    │ │
│                            │          └────────────────────┘ │
└────────────────────────────┼────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                     server.ts (Hono)                         │
│  ┌──────────────────────────────────────┐                   │
│  │         GraphRunner.run()             │                   │
│  │  ┌────────┐  ┌─────────┐  ┌───────┐ │                   │
│  │  │evals ∥ │→│teaching │→│prompt │→│tutor│→│guard│      │
│  │  └────────┘  └─────────┘  └───────┘ │                   │
│  │                    ↓                  │                   │
│  │  return { aiResponse, trace,          │                   │
│  │           finalState }                │                   │
│  └──────────┬───────────────────────────┘                   │
│             │ emit('trace-complete')                        │
│             ▼ (fire-and-forget, no await)                   │
│  ┌──────────────────────────────────────┐                   │
│  │    TraceWriter (EventEmitter listener)│                   │
│  │  INSERT trace_runs + trace_nodes      │                   │
│  │  (async, errors logged only)          │                   │
│  └──────────┬───────────────────────────┘                   │
│             ▼                                               │
│  ┌──────────────────────────────────────┐                   │
│  │  PostgreSQL (trace_runs, trace_nodes) │                   │
│  └──────────────────────────────────────┘                   │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Key Module Changes

| 文件 | 变更 | 说明 |
|---|---|---|
| `agents/graph-runner.ts` | 修改 | 继承 EventEmitter, `run()` 返回 `finalState`, emit `trace-complete` |
| `agents/trace-writer.ts` | 新增 | 监听 trace-complete 事件，异步写入 DB |
| `db/schema.ts` | 修改 | 新增 traceRuns + traceNodes 表定义 + relations |
| `server.ts` | 修改 | 初始化 TraceWriter, 新增 GET /trace/runs, GET /trace/runs/:id |
| `test.html` | 修改 | AI 回复下方嵌入 trace 面板 + Gantt 图 |
| `trace.html` | 修改 | 支持从 DB 加载历史 + Gantt 瀑布图 |

---

## 4. Database Schema Design

### 4.1 trace_runs 表

```sql
CREATE TABLE trace_runs (
  id          SERIAL PRIMARY KEY,
  session_id  INTEGER NOT NULL,              -- 会话标识（test session = 999）
  round_index INTEGER NOT NULL,              -- 轮次编号（0-based）
  user_text   TEXT NOT NULL,                 -- 用户输入文本
  ai_response TEXT NOT NULL,                 -- AI 回复文本
  total_duration_ms INTEGER NOT NULL,        -- 总耗时（ms）
  state_snapshot JSONB,                      -- 完整 state 快照
  created_at  TIMESTAMP DEFAULT NOW()
);

-- 索引：按 session_id + created_at 查询历史
CREATE INDEX idx_trace_runs_session ON trace_runs(session_id, created_at DESC);
```

**stateSnapshot 结构：**
```typescript
{
  textEvaluation: TextEvaluationResult | null,
  pronunciationEvaluation: PronunciationEvaluationResult | null,
  teachingStrategy: TeachingEngineOutput | null,
  assembledPrompt: string,        // 截断到 4000 字符
  conversationHistory: Turn[],    // 截断到最近 10 轮
  corrections: TextError[],
  guardVerdict: GuardVerdict,
  guardRetries: number,
  agenda: AgendaSnapshot | null,
  pipelineError: string | null,
}
```

### 4.2 trace_nodes 表

```sql
CREATE TABLE trace_nodes (
  id           SERIAL PRIMARY KEY,
  trace_run_id INTEGER NOT NULL REFERENCES trace_runs(id) ON DELETE CASCADE,
  node_name    TEXT NOT NULL,               -- "text-evaluator" | "teaching-engine" | ...
  duration_ms  INTEGER NOT NULL,            -- 节点执行耗时
  start_time   BIGINT,                      -- Date.now() 时间戳
  end_time     BIGINT,                      -- Date.now() 时间戳
  input        JSONB,                       -- 从 state 读取的输入快照
  output       JSONB,                       -- 节点输出的 state update
  status       TEXT DEFAULT 'ok'            -- "ok" | "skip" | "error"
);

-- 索引：按 trace_run_id 查询该轮所有节点
CREATE INDEX idx_trace_nodes_run ON trace_nodes(trace_run_id);
```

### 4.3 Drizzle ORM 定义

```typescript
// db/schema.ts 追加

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
```

---

## 5. Key Code Design

### 5.1 GraphRunner (修改)

```typescript
// graph-runner.ts
import { EventEmitter } from "events";

export class GraphRunner extends EventEmitter {
  // ... 现有字段

  async run(finalizedText: string): Promise<GraphRunnerResult> {
    // ... 现有逻辑
    const result = await this.graph.invoke(inputState, { configurable: { thread_id: threadId } });
    this.roundIndex++;
    const duration = Date.now() - startTime;

    const graphResult = {
      aiResponse: result.aiResponse || "...",
      corrections: result.corrections || [],
      conversationHistory: result.conversationHistory || [],
      trace: result.trace || [],
      error: result.pipelineError || null,
    };

    // 异步 emit trace 事件（fire-and-forget，不 await）
    this.emit("trace-complete", {
      sessionId: this.config.sessionMeta.sessionId,
      roundIndex: this.roundIndex - 1,
      userText: finalizedText,
      aiResponse: graphResult.aiResponse,
      totalDurationMs: duration,
      trace: result.trace || [],
      finalState: result, // 完整 LangGraph state
    });

    return graphResult;
  }
}
```

### 5.2 TraceWriter (新增)

```typescript
// agents/trace-writer.ts
import { eq } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { traceRuns, traceNodes } from "../db/schema.js";

export interface TraceCompletePayload {
  sessionId: number;
  roundIndex: number;
  userText: string;
  aiResponse: string;
  totalDurationMs: number;
  trace: NodeTrace[];
  finalState: any;
}

export function initTraceWriter(runner: GraphRunner): void {
  runner.on("trace-complete", (payload: TraceCompletePayload) => {
    // fire-and-forget: 不 await，仅日志错误
    writeTrace(payload).catch(err =>
      console.error("[trace-writer] Failed to persist trace:", err)
    );
  });
}

async function writeTrace(payload: TraceCompletePayload): Promise<void> {
  const db = getDb();
  const snapshot = buildSnapshot(payload.finalState);

  // 事务：trace_runs + trace_nodes
  const [run] = await db.insert(traceRuns).values({
    sessionId: payload.sessionId,
    roundIndex: payload.roundIndex,
    userText: payload.userText,
    aiResponse: payload.aiResponse,
    totalDurationMs: payload.totalDurationMs,
    stateSnapshot: snapshot,
  }).returning();

  if (payload.trace.length > 0) {
    await db.insert(traceNodes).values(
      payload.trace.map(t => ({
        traceRunId: run.id,
        nodeName: t.node,
        durationMs: t.durationMs,
        startTime: t.startTime,
        endTime: t.endTime,
        input: t.input,
        output: t.output,
        status: t.node === "pronunciation-evaluator" ? "skip" : "ok",
      }))
    );
  }

  console.log(`[trace-writer] Persisted round ${payload.roundIndex}: run_id=${run.id}, ${payload.trace.length} nodes`);
}

function buildSnapshot(state: any): Record<string, any> {
  return {
    textEvaluation: state.textEvaluation,
    pronunciationEvaluation: state.pronunciationEvaluation,
    teachingStrategy: state.teachingStrategy,
    assembledPrompt: (state.assembledPrompt || "").slice(0, 4000),
    conversationHistory: (state.conversationHistory || []).slice(-10),
    corrections: state.corrections,
    guardVerdict: state.guardVerdict,
    guardRetries: state.guardRetries,
    agenda: state.agenda,
    pipelineError: state.pipelineError,
  };
}
```

### 5.3 API 端点

```typescript
// server.ts 追加

// 查询历史 trace 列表
app.get("/trace/runs", async (c) => {
  const limit = Number(c.req.query("limit") || 50);
  const sessionId = c.req.query("sessionId") ? Number(c.req.query("sessionId")) : undefined;

  const db = getDb();
  let query = db.select().from(traceRuns).orderBy(desc(traceRuns.createdAt)).limit(limit);
  // 如果有 sessionId 筛选则加 where

  const runs = await query;
  return c.json({ runs });
});

// 查询单轮完整数据
app.get("/trace/runs/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = getDb();

  const [run] = await db.select().from(traceRuns).where(eq(traceRuns.id, id));
  const nodes = await db.select().from(traceNodes).where(eq(traceNodes.traceRunId, id));

  return c.json({ run, nodes });
});
```

---

## 6. Frontend Design

### 6.1 /test 页面 — Trace 面板嵌入

AI 回复消息下方新增可展开区域：

```
┌──────────────────────────────────────────────┐
│ [AI] Oh, you went to the store yesterday!    │  ← 现有 AI 消息气泡
│      That's great. Just a quick tip...       │
│      4650ms · Round 1                        │
├──────────────────────────────────────────────┤
│ 🔍 Pipeline Trace                      [▼]   │  ← Trace 面板头部（可点击）
│                                              │
│  ┌─ Gantt 瀑布图 ──────────────────────────┐ │
│  │                                         │ │
│  │  text-eval     ████████ 1604ms          │ │
│  │  pron-eval     ·         0ms (skip)     │ │
│  │  teaching-eng       ██████████████ 2531  │ │
│  │  prompt-asm              · 1ms          │ │
│  │  conversation      ████████ 1578ms      │ │
│  │  safety-guard           ███ 531ms       │ │
│  │                                         │ │
│  │  0s         2s         4s         6s    │ │
│  └─────────────────────────────────────────┘ │
│                                              │
│  ┌─ Node Cards ───────────────────────────┐  │
│  │ 📝 Text Evaluator     ok    1604ms  ▼ │  │
│  │ ├─ Input: { transcriptText: "I go..." }│  │
│  │ └─ Output: { errors: [...] }           │  │
│  ├────────────────────────────────────────┤  │
│  │ 🧠 Teaching Engine     ok    2531ms ▼ │  │
│  │ ├─ Input: { textEvaluation: {...} }    │  │
│  │ └─ Output: { strategy: "active_..." }  │  │
│  └────────────────────────────────────────┘  │
└──────────────────────────────────────────────┘
```

### 6.2 /trace 页面 — 历史回放 + 瀑布图

```
┌──────────────────────────────────────────────────────┐
│  Pipeline Trace Viewer                               │
│  ┌─────────────┐  [Run 3 Test Cases]                 │
│  │ History (12) │                                    │
│  │ ┌──────────┐ │   ┌─ Selected Round ────────────┐ │
│  │ │#12 4.7s  │ │   │  User: "I goed to..."      │ │
│  │ │#11 6.3s ←│ │   │  AI: "Oh, you went to..."  │ │
│  │ │#10 5.1s  │ │   │                             │ │
│  │ │#9  4.2s  │ │   │  ┌─ Gantt Waterfall ──────┐ │ │
│  │ │...       │ │   │  │  (SVG 瀑布图)           │ │ │
│  │ └──────────┘ │   │  └────────────────────────┘ │ │
│  └─────────────┘   │                             │ │
│                     │  ┌─ Node Details ──────────┐ │ │
│                     │  │ (同 test 页面节点卡片)   │ │ │
│                     │  └────────────────────────┘ │ │
│                     └─────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

### 6.3 SVG 瀑布图规格

| 属性 | 值 |
|---|---|
| 宽度 | 100%（父容器宽度） |
| 高度 | 节点数 × 36px + padding |
| 节点色条高度 | 24px |
| 行间距 | 12px |
| X 轴 | 0ms ~ totalDurationMs（自适应刻度） |
| 并行节点 | 共享同一行 Y 坐标（左右并排） |
| 依赖箭头 | SVG `<line>` + `<marker>` arrowhead，从上游节点右端 → 下游节点左端 |
| 并行框 | SVG `<rect>` 虚线边框包裹并行节点组 |
| 颜色映射 | 复用 NODE_META 中已定义的节点颜色 |

---

## 7. Design Decisions Log

| # | 决策 | 选择 | 理由 | 备选方案 |
|---|---|---|---|---|
| D1 | 异步机制 | Node.js EventEmitter | 零依赖、原生、fire-and-forget | Bull/Redis Queue（过重）|
| D2 | 瀑布图渲染 | 纯 SVG | 无第三方依赖，轻量 | Chart.js/D3（引入框架）|
| D3 | stateSnapshot 存储 | JSONB 全量 | 支持历史完整回放 | 仅存差异（复杂度高）|
| D4 | assembledPrompt 截断 | 4000 字符 | 保留关键信息，避免过大 | 不截断（可能 >10KB）|
| D5 | conversationHistory 截断 | 最近 10 轮 | 够用且控制大小 | 全量存储（可能 >50KB）|
| D6 | GraphRunner API | 继承 EventEmitter | 一处 emit 多处监听 | 回调函数（不够灵活）|
| D7 | trace 表与 sessions 表关系 | 独立表，无 FK | trace 是观测数据，不应约束核心表 | FK 到 sessions（增加耦合）|

---

## 8. Risks & Mitigations

| 风险 | 影响 | 概率 | 缓解措施 |
|---|---|---|---|
| DB 写入失败导致内存泄漏 | 高 | 低 | listener 内 try/catch，最多重试 1 次 |
| stateSnapshot JSONB 过大 | 中 | 低 | assembledPrompt 截断 4000 字符，conversationHistory 截断 10 轮 |
| 大量历史数据拖慢 /trace 页面 | 中 | 中 | GET /trace/runs 分页 + limit，前端虚拟滚动（后期）|
| EventEmitter 进程崩溃丢失 trace | 低 | 低 | MVP 可接受；后期可迁移到 Redis Pub/Sub |
| SVG 瀑布图在窄屏下挤压 | 低 | 中 | 最小宽度 600px，横向滚动 |

---

## 9. Web Frontend MVP Design

> Generated: 2026-06-06
> Source: /devflow:blueprint — Web Frontend
> Tech stack: Expo SDK 52 + React Native 0.76.9 + React 18.3.1 + Expo Router

### 9.1 Business Flow

```mermaid
flowchart TD
    A[打开应用] --> B{已登录?}
    B -->|否| C[登录页 — 输入昵称]
    C --> D[保存到 AsyncStorage]
    D --> E[首页]
    B -->|是| E
    E --> F[选择 CEFR 等级]
    F --> G[选择学习场景]
    G --> H[POST /test/session]
    H --> I[进入对话页]
    I --> J[WebSocket 连接]
    J --> K[语音对话循环]
    K --> L{结束对话?}
    L -->|是| M[进入报告页]
    M --> N{再来一轮?}
    N -->|是| E
    N -->|否| O[返回首页]
```

### 9.2 Component Architecture

```
app/
├── _layout.tsx          ← ThemeProvider + AuthProvider + Stack
├── login.tsx            ← 简易登录
├── (tabs)/
│   ├── _layout.tsx      ← Tab Navigator (首页/进度/设置)
│   ├── index.tsx        ← 首页：场景选择 + CEFR 选择器
│   ├── progress.tsx     ← 学习进度
│   └── settings.tsx     ← 个人设置
├── chat.tsx             ← 语音对话页
└── report.tsx           ← 会话报告页

src/
├── design/tokens.ts     ← 设计 Token + 双主题
├── contexts/
│   ├── ThemeContext.tsx   ← 主题管理
│   └── AuthContext.tsx    ← 用户状态
├── types/
│   ├── api.ts           ← REST API 类型
│   └── ws.ts            ← WebSocket 协议类型
├── services/
│   ├── http.service.ts    ← HTTP 请求
│   ├── websocket.service.ts ← WebSocket 管理
│   └── audio/
│       ├── capture.ts     ← 音频采集
│       └── playback.ts    ← TTS 播放
├── hooks/
│   ├── useVoiceChat.ts    ← 语音对话状态机
│   └── useScenarios.ts    ← 场景列表
└── components/
    ├── ScenarioCard.tsx
    ├── ChatBubble.tsx / ChatList.tsx
    ├── MicButton.tsx / InterruptButton.tsx
    ├── ConnectionStatus.tsx
    ├── StatsCard.tsx / CEFRProgressBar.tsx
    └── correction/
        ├── CorrectionList.tsx
        └── ErrorDistribution.tsx
```

### 9.3 Voice Chat State Machine

```
idle → connecting → ready → listening → processing → playing → ready (loop)
                                  ↑                      ↓
                                  └──── error ←──────────┘
States:
  idle         — 初始状态
  connecting   — WebSocket 连接中
  ready        — 等待用户输入
  listening    — 用户说话中（录音）
  processing   — 发送文本，等待 AI 回复
  playing      — AI 回复播放中
  error        — 异常状态
```

### 9.4 WebSocket Protocol

| Direction | Type | Description |
|---|---|---|
| Client → Server | `audio_chunk` | PCM base64, 16kHz, Int16 |
| Client → Server | `barge_in` | 打断信号 |
| Client → Server | `ping` | 心跳 |
| Server → Client | `connected` | 连接成功 |
| Server → Client | `transcript` | ASR 识别结果（interim + final） |
| Server → Client | `tts_stream` | TTS PCM base64 流 |
| Server → Client | `session_event` | 阶段切换/会话结束 |
| Server → Client | `error` | 错误消息 |
| Server → Client | `pong` | 心跳响应 |

### 9.5 HTTP API

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/scenarios` | — | `{ scenarios: ScenarioInfo[] }` |
| POST | `/test/session` | `{ scenarioCode, startPhase? }` | `{ session: SessionConfig }` |
| POST | `/test/text` | `{ text }` | `TextResponse` |

### 9.6 Design Tokens

- **14 语义颜色**: primary, primaryLight, accent, success, warning, error, background, surface, surfaceAlt, text, textSecondary, textMuted, border, userBubble, aiBubble
- **6 级排版**: heading1(28/36/700), heading2(22/30/600), heading3(18/26/600), body(16/24/400), bodyBold(16/24/600), caption(14/20/400), small(12/18/400)
- **8 级间距**: xs(4), sm(8), md(12), lg(16), xl(20), xxl(24), xxxl(32)
- **5 级圆角**: sm(4), md(8), lg(12), xl(16), full(9999)

### 9.7 Design Decisions

| # | 决策 | 选择 | 理由 | 备选 |
|---|---|---|---|---|
| D8 | 前端框架 | Expo (React Native Web) | 后期可编译 iOS/Android APK | Pure React / Next.js |
| D9 | 路由方案 | Expo Router (文件路由) | 类 Next.js，学习成本低 | React Navigation |
| D10 | 状态管理 | React Context + hooks | MVP 简单够用 | Redux / Zustand |
| D11 | 样式方案 | StyleSheet.create | React Native 标准方式 | Tailwind / styled-components |
| D12 | 暗色模式 | ThemeContext + 系统 Scheme | 原生支持，自动跟随 | 手动切换 |
| D13 | 持久化 | AsyncStorage | Expo 内置，简单 KV 存储 | SQLite / MMKV |
| D14 | 音频采集 | Web Audio API + ScriptProcessor | 无需额外依赖 | WebRTC (过重) |

---

## 10. Continuous Ability Score System

> Generated: 2026-06-06
> Source: /devflow:blueprint — Ability Score
> Scope: mvp/server + mvp/client

### 10.1 Business Flow — Placement Test

```mermaid
flowchart TD
    A[新用户首次登录] --> B{有历史能力值?}
    B -->|无| C[进入水平测试 /placement]
    C --> D[系统: 首轮提问 B1 难度]
    D --> E[用户: 语音回答]
    E --> F[评估: 语法 + 词汇 + 发音 + 流利度]
    F --> G{置信度达标?}
    G -->|是| H[终止测试, 输出能力值]
    G -->|否 且 <20轮| I{用户表现?}
    I -->|好| J[难度 +1 级]
    I -->|差| K[难度 -1 级]
    I -->|一般| L[难度不变]
    J --> D
    K --> D
    L --> D
    H --> M[结果页 /placement-result]
    M --> N[持久化到后端 + AsyncStorage]
    N --> O[进入首页]
```

### 10.2 Ability Score Data Model

| Field | Type | Range | Description |
|---|---|---|---|
| overall | number | 0-1000 | 综合能力值，4 维加权计算 |
| grammar | number | 0-1000 | 语法准确度子分 |
| vocabulary | number | 0-1000 | 词汇能力子分 |
| pronunciation | number | 0-1000 | 发音准确度子分 |
| fluency | number | 0-1000 | 流利度子分 |
| cefrLevel | string | A0~C2 | CEFR 锚定等级 |
| confidence | number | 0-1 | 评估置信度 |
| assessedAt | number | unix ms | 评估时间戳 |
| rounds | number | 5-20 | 评估所用轮数 |

### 10.3 Dimension Weights

| 维度 | 权重 | 评估方式 | 纯文本模式 |
|---|---|---|---|
| 语法 (grammar) | 30% | 文本评估器 — 语法错误数/严重度评分 | 正常评估 |
| 词汇 (vocabulary) | 25% | 文本评估器 — 词汇多样性/搭配准确度 | 正常评估 |
| 发音 (pronunciation) | 25% | 发音评估器 (Azure) — 音素准确度 | 默认值 300 |
| 流利度 (fluency) | 20% | 音频信号 — 语速/停顿频率/时长 | 默认值 300 |

综合分 = grammar × 0.30 + vocabulary × 0.25 + pronunciation × 0.25 + fluency × 0.20

### 10.4 CEFR Score Mapping

| CEFR | 分数区间 | 难度参数 |
|---|---|---|
| A0 (入门) | 0-99 | — |
| A1 | 100-199 | 150 |
| A2 | 200-299 | 250 |
| B1 | 300-399 | 350 |
| B2 | 400-499 | 450 |
| C1 | 500-599 | 550 |
| C2 | 600+ | 650 |

### 10.5 Adaptive Algorithm

- **起始难度**: 300 (B1) — 中等水平起点
- **难度调整**: 每轮评估后根据最近 3 轮趋势 ±30
- **终止 — 置信度达标**: 最近 5 轮综合分标准差 < 15
- **终止 — 上限**: 20 轮强制终止
- **终止 — 下限**: 最少 5 轮（避免过早收敛）
- **最终分**: 最近 5 轮综合分的平均值

### 10.6 New API Endpoints

| Method | Path | Request | Response |
|---|---|---|---|
| POST | `/placement/start` | — | `{ sessionId, openingQuestion, difficulty, round: 1 }` |
| POST | `/placement/answer` | `{ sessionId, text, audioBase64? }` | `{ round, scores, nextQuestion?, isComplete?, result? }` |
| GET | `/placement/result/:sessionId` | — | `AbilityScore` |

### 10.7 New Frontend Routes

| Route | Page | Description |
|---|---|---|
| `/placement` | 水平测试对话页 | 复用 ChatBubble/MicButton，新增进度指示器 |
| `/placement-result` | 测试结果页 | 综合分 + 4 维条状图 + CEFR 等级 |

### 10.8 Design Decisions

| # | 决策 | 选择 | 理由 | 备选 |
|---|---|---|---|---|
| D15 | 起始难度 | B1 (300分) | 中等水平，DET 同样从中等起步 | A1 起步（太慢）/ C1 起步（太陡）|
| D16 | 收敛算法 | 最近5轮标准差 < 15 | 简单可靠，DET 同类方案 | 贝叶斯推断（过重）|
| D17 | 难度步长 | ±30 每轮 | 粗粒度适配，20 轮内可覆盖 A1-C1 | ±10（太慢）/ ±50（太粗）|
| D18 | 纯文本模式默认值 | 发音/流利度 = 300 | 音频通道未就绪时不阻塞测试 | 仅用 2 维评估（降低准确度）|
| D19 | 挑战模式 | 难度从当前 +100 起步 | 明确区分"测评"和"挑战" | 同一起始难度（无法区分）|

### 10.9 Risks & Mitigations

| 风险 | 影响 | 概率 | 缓解措施 |
|---|---|---|---|
| 纯文本模式评分偏差 | 中 | 中 | 发音/流利度用默认值，UI 标注"基于文本的初步评级" |
| 自适应过拟合 | 低 | 低 | 最少 5 轮 + 标准差阈值双重保障 |
| 挑战模式用户挫败感 | 低 | 中 | 失败时保持原值不降级 |
| 发音评估器不可用 | 高 | 中 | 降级为默认值 300，标记 confidence 降低 |

---

*Generated by /devflow:blueprint*
