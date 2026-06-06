# Design Specification

> Generated: 2026-05-29
> Source: /devflow:blueprint
> Based on: devflow/requirements.md

## Business Process Flow

```mermaid
flowchart TB
    subgraph 入口[" "]
        direction LR
        START([用户进入平台]) --> LOGIN{首次使用?}
        LOGIN -->|是| ASSESS[初始能力评估<br/>简短口语测试 + 目标调研]
        LOGIN -->|否| LOAD[加载 Learner Profile]
        ASSESS --> SCENE
        LOAD --> SCENE
    end

    SCENE{选择训练场景}

    subgraph 预置场景["预置场景"]
        direction LR
        IELTS["雅思口语<br/>Part1-3真题/话题卡"]
        TOEFL["托福口语<br/>独立+综合任务"]
        BIZ["商务英语<br/>会议/谈判/邮件"]
        DAILY["日常对话<br/>旅游/购物/社交"]
        INTERVIEW["求职面试<br/>英文面试模拟"]
        CUSTOM_S["自定义场景<br/>设定话题/角色/难度"]
    end

    SCENE -->|选择场景| 预置场景
    SCENE -->|自建场景| CUSTOM_S
    CUSTOM_S --> |"设定: 话题+角色+目标能力"| MODE

    subgraph 模式选择[" "]
        direction TB
        MODE{选择训练模式}
    end

    预置场景 --> MODE

    subgraph 自由对话["自由对话模式 - 场景驱动"]
        direction TB
        FT1["AI 基于场景扮演角色"] --> FT2["用户语音回复"]
        FT2 --> FT3["AI 回应 + 场景推进"]
        FT3 --> FT4{"会话结束?"}
        FT4 -->|继续| FT2
        FT4 -->|结束| FT5["生成评估报告"]
        FT5 --> FT6["更新 Learner Profile"]
    end

    subgraph 发音纠正["发音纠正模式 - 场景驱动"]
        direction TB
        PC1["加载场景相关例句"] --> PC2["用户跟读录音"]
        PC2 --> PC3["音素级评分"]
        PC3 --> PC4{"操作?"}
        PC4 -->|再练一次| PC2
        PC4 -->|下一句| PC1
        PC4 -->|结束| PC5["保存练习记录"]
    end

    MODE -->|自由对话| 自由对话
    MODE -->|发音纠正| 发音纠正

    FT6 --> EXIT([会话结束])
    PC5 --> EXIT
    EXIT --> END([查看进度或退出])
```

## System Architecture

```mermaid
flowchart TB
    subgraph Browser["浏览器 (Chrome/Safari)"]
        UI["Next.js 16 SPA"]
        LK_CLIENT["LiveKit Client SDK"]
        UI --- LK_CLIENT
    end

    subgraph Media["媒体层"]
        LK_SFU["LiveKit SFU<br/>回声消除/AGC/打断检测"]
    end

    subgraph Speech["语音处理"]
        ASR["Deepgram Nova-3<br/>流式STT <300ms"]
        TTS["Cartesia Sonic 3<br/>流式TTS ~40ms"]
    end

    subgraph Agent["Agent 编排层 (LangGraph StateGraph)"]
        direction TB
        ORCH["Orchestrator<br/>Supervisor 路由"]
        CONV["Conversation Agent<br/>Claude Opus 4.6"]
        GUARD["Guard Agent<br/>GPT-5.3 Instant"]
        PRON_EVAL["Pronunciation Evaluator<br/>GPT-5.5 + Azure"]
        GRAM_EVAL["Grammar Evaluator<br/>GPT-5.5"]
        PROFILE["Learner Profiling Agent<br/>Claude Opus 4.6"]
    end

    subgraph External["外部 API"]
        AZURE["Azure Pronunciation<br/>Assessment"]
    end

    subgraph Data["数据层"]
        DB["PostgreSQL<br/>Drizzle ORM"]
    end

    Browser <-->|WebRTC/UDP| LK_SFU
    LK_SFU <-->|音频流| ASR
    LK_SFU <-->|音频流| TTS
    ASR -->|转写文本| ORCH
    ORCH --> CONV
    CONV -->|AI回复文本| GUARD
    GUARD -->|通过| TTS
    GUARD -->|拦截| CONV
    ORCH -.->|Send API 并行| PRON_EVAL
    ORCH -.->|Send API 并行| GRAM_EVAL
    PRON_EVAL --> AZURE
    PRON_EVAL --> DB
    GRAM_EVAL --> DB
    CONV --> DB
    PROFILE --> DB
    DB --> PROFILE
    PROFILE -.->|注入Profile| CONV
    UI <-->|HTTP/WS| Agent
```

## Agent Collaboration Flow (Hot Path + Async)

```mermaid
sequenceDiagram
    actor User
    participant LiveKit as LiveKit SFU
    participant ASR as Deepgram Nova-3
    participant Orch as Orchestrator (LangGraph)
    participant Conv as Conversation Agent (Claude 4.6)
    participant Guard as Guard Agent (GPT-5.3)
    participant TTS as Cartesia Sonic 3
    participant PronEval as Pronunciation Evaluator (async)
    participant GramEval as Grammar Evaluator (async)
    participant Profile as Learner Profiling (post-session)

    User->>LiveKit: 语音输入
    LiveKit->>ASR: 音频流
    ASR-->>Orch: 转写文本 (streaming)
    Orch->>Conv: 转发文本 + LearnerState
    Conv-->>Guard: 生成回复 (streaming tokens)
    Guard-->>TTS: 审核通过 → 文本流
    Guard-->>Conv: 审核不通过 → 重新生成
    TTS-->>LiveKit: 音频流
    LiveKit-->>User: AI 语音回复

    Note over Orch,PronEval: 异步并行 (不影响主链路)
    Orch->>PronEval: Send API 触发
    Orch->>GramEval: Send API 触发
    PronEval->>PronEval: Azure评估 + GPT-5.5分析 → DB
    GramEval->>GramEval: GPT-5.5分析 → DB

    Note over Profile: 会话结束后触发
    Profile->>Profile: 事实提取 + 画像更新 → DB
```

## Scope & Boundaries

### In Scope

- 5 类预置学习场景（雅思口语/托福口语/商务英语/日常对话/求职面试）
- 用户自定义场景（自定义话题、角色、目标能力）
- 自由对话模式：场景驱动的角色扮演对话
- 发音纠正模式：场景相关例句跟读 + 音素级反馈
- 6 Agent 协作架构（Orchestrator + Conversation + Pronunciation Evaluator + Grammar Evaluator + Guard + Learner Profiling）
- 全链路流式语音（ASR → LLM → TTS），目标延迟 < 2s
- 会话后评估报告（发音评分、语法错误、词汇统计、场景适配度）
- 跨会话 Learner Profile（用户事实记忆、薄弱点追踪）
- 学习进度看板
- PWA 移动端适配
- 初始能力评估（首次使用时的简短口语测试）

### Out of Scope (Non-Goals)

- 教材同步和 CMS 内容管理系统
- 社交功能（排行榜、好友对战、SNS 分享）
- 自部署 AI 模型（V1 全部使用云端 API）
- 多语言支持（仅英语）
- 离线模式
- 家长监控/教师管理后台
- 支付与订阅系统
- 实时人工外教接入

## Technical Standards

- **语言:** TypeScript strict mode
- **前端:** Next.js 16 (App Router) + React 19 + Tailwind CSS + shadcn/ui
- **数据库:** PostgreSQL + Drizzle ORM
- **媒体传输:** LiveKit WebRTC SFU
- **Agent 编排:** LangGraph StateGraph (Supervisor 模式)
- **ASR:** Deepgram Nova-3 (流式, <300ms)
- **TTS:** Cartesia Sonic 3 (流式, <50ms model latency)
- **LLM-对话:** Claude Opus 4.6
- **LLM-评估:** GPT-5.5
- **LLM-安全:** GPT-5.3 Instant
- **发音评估:** Azure Pronunciation Assessment API
- **编码规范:** ESLint + Prettier, 按 feature 分层目录结构
- **性能目标:** 端到端语音延迟 < 2s, TTFT < 1.7s
- **错误处理:** 优雅降级, ASR/TTS/LLM 失败不崩溃, 最多重试 2 次

## Design Decisions

| Decision | Rationale | Alternatives Considered |
|---|---|---|
| 混合 LLM 策略 (Claude + GPT-5.5 + GPT-5.3) | Conversation Agent 需要低 TTFT + 强指令遵循; Evaluator 需要最强推理; Guard 需要便宜+快 | 单一 GPT-5.5 (TTFT 3s 太慢); 单一 Claude (推理弱于 GPT-5.5) |
| LangGraph StateGraph (Supervisor 模式) | 显式类型化 LearnerState, 条件路由支持教学分支, Checkpoint 支持跨会话持久化 | CrewAI (线性流不适合教学分支); AutoGen (停更风险) |
| LiveKit SFU (WebRTC/UDP) 而非 WebSocket | 回声消除/AGC 原生支持, 打断检测, 弱网恢复优于 TCP | WebSocket/TCP (延迟更高, 无原生 AEC, 打断难实现) |
| 级联管道 (ASR→LLM→TTS) 而非 Speech-to-Speech | 可截获转写文本给评估 Agent, 可注入 CEFR 约束, 可控制 TTS 输出 | GPT-4o Realtime (可控性差, 无法分离评估) |
| Azure Pronunciation Assessment (而非自建模型) | 0.897 Pearson IELTS 验证, 多维度评分, K12 学校已验证, 7 语言 SDK | 自建 GOPT/MultiPA (需 GPU 自部署, V1 不碰); ELSA API (未公开验证数据) |
| Deepgram Nova-3 + Cartesia Sonic 3 联合方案 | 唯一原生流式 ASR + 最低延迟 TTS 组合, 已有成熟联合部署参考 | Deepgram + ElevenLabs (TTS 延迟 130ms 太高); Whisper + Kokoro (无原生流式) |
| 场景驱动架构 (5 预置 + 自定义) | 用户需要针对性训练而非泛化对话, 场景是内容组织和 AI 角色扮演的锚点 | 纯自由对话 (缺乏针对性, K12 应试场景不可用) |

## Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| 多厂商 API 集成复杂度高 (5 个不同 API) | 开发周期延长, 调试困难 | High | 每个 API 独立封装 Adapter 层, 统一错误处理和重试逻辑 |
| 端到端延迟超标 (>2s) | 用户体验差, 对话不自然 | Medium | 全链路流式, TTS 首 token 即开始播放; 预留降级开关 (短模型/跳过 Guard) |
| Claude Opus 4.6 / GPT-5.5 API 不稳定或限流 | 服务中断 | Medium | 实现 fallback 链路: Claude → GPT-5.5, GPT-5.5 → GPT-5.3; 限流时排队 |
| 非母语口音 ASR 精度不足 (特别是 K12 中国学生) | 转写错误导致对话偏离 | Medium | Deepgram Nova-3 针对中文口音调优; 备选 GPT-4o-transcribe (最高精度) |
| Azure 发音评估 对中国口音覆盖不足 | 评分偏差, 用户信任下降 | Low | 结合 GPT-5.5 做二次校准; 长期收集数据自建模型 |
| LangGraph StateGraph Checkpoint 跨会话持久化问题 | Learner Profile 无法跨会话生效 | Low | 早期降级为每次会话结束后手动写入 DB; 下次会话从 DB 读取注入 |
| LiveKit WebRTC 在中国网络环境连通性问题 | 部分用户无法使用 | Medium | 部署国内 LiveKit 节点或使用国内 CDN 加速 STUN/TURN |
| 多个 Agent 并发导致 LLM 费用不可控 | 运营成本超预算 | Medium | Guard Agent 用便宜模型; Evaluator 仅在会话结束时批量执行; 设置每次会话最大 token 上限 |

---

---

## 7. Test Infrastructure Blueprint (R-017 ~ R-039)

### 7.1 Business Process Flow

```mermaid
flowchart TB
    subgraph Phase1["阶段1：测试基础设施"]
        A1["搭建 Vitest 单元测试框架"] --> A2["搭建 Playwright E2E 框架"]
        A1 --> A3["创建 Mock Helpers & Fixtures"]
        A3 --> A4["初始化测试数据库"]
    end

    Phase1 --> Phase2

    subgraph Phase2["阶段2：API 适配器 Contract Test"]
        B1["Cartesia TTS 测试"] --> B1a{"API 返回 200?"}
        B1a --"否 (404)"--> B1b["修复: 升级 API Version Header<br/>验证 voice_id 和 model"]
        B1b --> B1a
        B1a --"是"--> B2["Deepgram ASR 测试"]
        B2 --> B3["DeepSeek LLM 测试"]
        B3 --> B4["Azure 发音评估 测试"]
        B4 --> B5["Claude LLM 测试"]
        B5 --> B6["OpenAI LLM 测试"]
    end

    Phase2 --> Phase3

    subgraph Phase3["阶段3：LangGraph Agent 节点单元测试"]
        C1["orchestratorNode"] --> C2["conversationAgentNode"]
        C2 --> C3["guardAgentNode"]
        C3 --> C4["pronunciationEvaluatorNode"]
        C4 --> C5["grammarEvaluatorNode"]
        C5 --> C6["learnerProfilingNode"]
    end

    Phase3 --> Phase4

    subgraph Phase4["阶段4：Pipeline 集成测试"]
        D1["AudioProcessor 工具函数"] --> D2["ASRStream 音频采集→转写"]
        D2 --> D3["TTSStream 文本→语音播放"]
        D3 --> D4["E2EPipeline 全链路串联"]
    end

    Phase4 --> Phase5

    subgraph Phase5["阶段5：页面 E2E 测试"]
        E1["'/chat' 语音对话页"] --> E2["'/pronunciation' 发音练习页"]
        E2 --> E3["'/progress' 学习进度页"]
    end

    Phase5 --> Done["全部 23 项需求验收<br/>npm test 一键通过"]
```

### 7.2 Spec Boundaries

**In Scope:**
- Vitest 单元测试框架配置 + Playwright E2E 框架配置
- 全部 6 个外部 API 适配器的 contract test
- 全部 6 个 LangGraph Agent 节点的单元测试
- 全部 4 个 Pipeline 模块的集成测试
- 3 个页面核心用户流程的 Playwright E2E 测试
- Cartesia `/tts/bytes` 404 问题修复
- 测试数据库独立建库/迁移/种子/清理脚本
- `npm test` 一键运行全部测试

**Out of Scope (Non-Goals):**
- 性能测试 / 压力测试 / 负载测试
- 安全渗透测试
- CI/CD 流水线配置
- 修改业务逻辑代码（除非测试暴露 bug）
- 修改数据库 schema
- 移动端专项测试
- 国际化 / 多语言测试

### 7.3 Technical Standards

| 项目 | 选型 | 原因 |
|------|------|------|
| 单元测试框架 | Vitest | 与 Vite/Next.js 生态原生兼容，速度快 |
| E2E 框架 | Playwright | 多浏览器支持，自动等待，trace 录制 |
| Mock 策略 | Vitest built-in mock | vitest.fn 覆盖单元 mock |
| 测试数据库 | 独立 PostgreSQL database `test_ai_english` | 与开发库隔离 |
| 覆盖率工具 | v8 (Vitest 内置) | 零配置，速度快 |
| 测试文件位置 | `__tests__/` co-located | 测试与源码就近放置 |

### 7.4 Design Decisions

**DD-T01: Cartesia 404 修复方案**
- **选择:** 升级 `Cartesia-Version` header 从 `2024-06-10` → `2026-03-01`，保留 voice `mode: "id"`，升级 model 从 `sonic-3` → `sonic-3.5`
- **理由:** 2026-06-01 后旧版 voice embeddings 已废弃

**DD-T02: Agent 节点测试 Mock 策略**
- **选择:** Mock DeepSeekAdapter 的 `generate()` 和 `stream()` 方法
- **理由:** vitest.mock 直接替换模块，不依赖网络，CI 可运行

**DD-T03: Pipeline 测试层级**
- **选择:** ASRStream/TTSStream 使用真实 API + mock AudioContext/MediaDevices
- **理由:** 混合模式要求集成测试用 sandbox API key

**DD-T04: E2E 测试数据策略**
- **选择:** Playwright 通过 `page.route()` 拦截 API 调用，注入 fixture 数据
- **理由:** 避免依赖真实外部服务，确保 E2E 稳定可重复

### 7.5 Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Cartesia API 版本持续变更 | 404 再次出现 | contract test 作为金丝雀 |
| Deepgram WebSocket mock 困难 | ASRStream 覆盖不足 | 分层：核心逻辑 mock，连接层手动测试 |
| AudioContext/mic mock 不完整 | 浏览器 API 差异 | 使用 happy-dom + 手动 mock |
| 本地 PostgreSQL 未安装 | 集成测试无法运行 | fallback: pg-mem SQLite |
| API key 过期或余额不足 | 集成测试失败 | 从 `.env.local` 读取，测试前检查 |

### 7.6 Revision History

| Date | Version | Author | Changes |
|------|---------|--------|---------|
| 2026-06-02 | 2.0 | yuxi.chen | Added test infrastructure blueprint (R-017 ~ R-039) |
| 2026-05-29 | 1.0 | yuxi.chen | Initial blueprint |

## 8. ASR Confidence Pipeline (R-040 ~ R-051)

### 8.1 Business Process Flow

```mermaid
flowchart TD
    subgraph 用户端
        A[🎤 用户说话] --> B[浏览器发送音频到服务端]
    end

    subgraph ASR 层
        B --> C[Deepgram ASR 识别]
        C --> D{返回逐词置信度?}
        D -->|是| E[构建 WordConfidence 数组<br/>每个词带 confidence 0~1]
        D -->|否| F[所有词 confidence = 1.0<br/>手动输入/无逐词数据]
    end

    subgraph 聚合层 — ASRBridge
        E --> G[累积 finalized 片段<br/>800ms 静默后触发]
        F --> G
        G --> H[构建 EnrichedTranscript<br/>text + words + overallConfidence]
    end

    subgraph 过滤层 — Text Scrubber
        H --> I{逐词检查置信度}
        I -->|confidence < 0.3| J[替换为 [uncertain:原始词]<br/>极低置信度 = ASR 可能听错]
        I -->|0.3 ≤ confidence < 0.7| K[保留原文<br/>标记为中等置信度词]
        I -->|confidence ≥ 0.7| L[保留原文<br/>高置信度 = 用户确实说了这个]
    end

    subgraph 评估层 — 主线 Pipeline
        J --> M[生成 scrubbed text<br/>+ mediumConfidenceWords 列表]
        K --> M
        L --> M
        M --> N[文本评估器]
        N --> O{评估策略}
        O -->|高置信度的语法错误| P[正常纠正]
        O -->|中等置信度的词| Q[跳过纠正<br/>prompt 提示可能是 ASR 错误]
        O -->|[uncertain:...] 标记| R[完全跳过<br/>不做任何纠正]
    end

    subgraph 决策层 — 教学引擎
        M --> S[教学引擎]
        S --> T{overallConfidence < 0.5?}
        T -->|是| U[降低纠正频率<br/>倾向 follow_up_question]
        T -->|否| V[正常策略决策]
    end

    subgraph 输出
        P --> W[AI 回复 + 纠正]
        Q --> W
        R --> W
        U --> W
        V --> W
        W --> X[TTS 合成 → 播放给用户]
    end
```

### 8.2 Data Flow Architecture

```mermaid
flowchart LR
    subgraph Adapter["ASR Adapter Layer"]
        DG["DeepgramAdapter<br/>words=true"] -->|"ASRTranscript<br/>{text, confidence, words?}"| BR
    end

    subgraph Bridge["ASR Bridge"]
        BR["ASRBridge<br/>累积 finalized chunks"] -->|"EnrichedTranscript<br/>{text, words[], overallConf,<br/>mediumConfWords[]}"| SP
    end

    subgraph Pipeline["Session Pipeline"]
        SP["SessionPipeline"] -->|"EnrichedTranscript"| GR
    end

    subgraph GraphRunner["GraphRunner"]
        GR["run()"] --> SC["scrubTranscript()<br/>硬过滤 < 0.3"]
        SC --> ST["state.transcriptText<br/>= scrubbed text"]
        GR --> ET["state.enrichedTranscript<br/>= raw enriched"]
    end

    subgraph Nodes["Pipeline Nodes"]
        ST --> TE["Text Evaluator<br/>+ prompt 注入<br/>mediumConfWords"]
        ET --> TE
        ET --> TEN["Teaching Engine<br/>+ overallConfidence<br/>context"]
        TE --> PA["Prompt Assembly"]
        TEN --> PA
        PA --> CT["Conversation Tutor"]
        CT --> SG["Safety Guard"]
    end
```

### 8.3 Key Interface Definitions

```typescript
// adapters/types.ts — 新增
interface WordConfidence {
  word: string;        // 原始识别词
  confidence: number;  // 0.0 ~ 1.0
  startMs?: number;    // 词在音频中的起始时间
  endMs?: number;      // 词在音频中的结束时间
}

interface EnrichedTranscript {
  text: string;                          // 完整文本
  words: WordConfidence[];               // 逐词置信度
  overallConfidence: number;             // 加权平均置信度
  mediumConfidenceWords: string[];       // 0.3~0.7 的词列表
  isFinal: boolean;
  timestamp: number;
}

// 扩展 ASRTranscript
interface ASRTranscript {
  text: string;
  isFinal: boolean;
  confidence: number;           // utterance-level
  timestamp: number;
  words?: WordConfidence[];     // ← 新增，可选
}

// 配置
interface ScrubConfig {
  hardFilterThreshold: number;   // default 0.3
  mediumThreshold: number;       // default 0.7
}
```

### 8.4 Scope & Boundaries

**In Scope:**
- `WordConfidence` + `EnrichedTranscript` 通用类型定义
- DeepgramAdapter 启用 `words=true` 逐词置信度
- ASRBridge 聚合多 chunk → EnrichedTranscript
- SessionPipeline + GraphRunner 接收 EnrichedTranscript
- 硬过滤器（scrubTranscript）：极低置信度词替换为 `[uncertain:原始词]`
- 文本评估器 prompt 注入中等置信度词列表
- 教学引擎 ASR 质量感知
- 手动文本输入向后兼容（enrichedTranscript = null）
- test.html trace 面板展示置信度

**Out of Scope (Non-Goals):**
- 不修改 ASR 服务本身的模型或参数
- 不改变前端 WebSocket 的 transcript 显示逻辑
- 不做发音评估器的改造（需要原始音频，独立后续任务）
- 不引入新的 ASR 提供者
- 不做 ASR 纠错/后处理（如 N-best reranking）

### 8.5 Technical Standards

| 项目 | 选型 | 原因 |
|------|------|------|
| 置信度粒度 | per-word | 可精准跳过单个不确定词，不误杀整句 |
| 过滤策略 | 混合（硬过滤 + prompt 提示） | 极低置信度(< 0.3) 硬替换，中等(0.3-0.7) prompt 提示，高(> 0.7) 正常评估 |
| 阈值配置 | 可通过 `ScrubConfig` 调整 | 不硬编码，支持后续 A/B 测试 |
| 向后兼容 | `enrichedTranscript: null` | 手动输入和 Web Speech API 无置信度时，行为与现状一致 |
| 通用抽象 | `ASRTranscript.words?` 可选字段 | 任何 ASR provider 返回 WordConfidence[] 即可接入 |

### 8.6 Design Decisions

**DD-C01: EnrichedTranscript vs 纯文本标注**
- **选择:** 全链路传递 `EnrichedTranscript` 结构体，硬过滤只生成 `transcriptText`
- **理由:** 保留完整信息——LLM 能看到 `[uncertain:北京]` 中的原始词（如中文 code-switch），可以做教学判断；纯文本标注法信息丢失太多
- **替代方案:** Approach A（文本标注法）——简单但丢弃原始词信息

**DD-C02: 硬过滤阈值 0.3 / 0.7**
- **选择:** < 0.3 硬过滤，0.3~0.7 prompt 提示，> 0.7 正常评估
- **理由:** Deepgram Nova-3 实测中，confidence < 0.3 的词几乎都是识别错误（如中文地名被识别为不相关的英文词）；0.3~0.7 是灰色地带，让 LLM 自行判断；> 0.7 几乎总是正确识别
- **风险:** 阈值可能因口音/语速需要调整，所以通过 `ScrubConfig` 配置化

**DD-C03: overallConfidence 计算方式**
- **选择:** 所有逐词 confidence 的加权平均（按词长加权）
- **理由:** 长词（如 "accommodation"）的置信度比短词（如 "a"）更有参考价值
- **替代方案:** 简单平均——对短词过多惩罚

**DD-C04: ASRBridge 聚合策略**
- **选择:** 在 800ms 静默后，将累积的所有 `ASRTranscript` chunks 合并为单个 `EnrichedTranscript`
- **理由:** 复用现有的静默检测机制，只需在触发 finalizedCallback 时额外调用 `buildEnrichedTranscript()`

### 8.7 Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Deepgram `words=true` 增加响应体积 | 网络开销增大，解析延迟 | 仅 finalized results 携带 words，interim 不传 |
| 阈值 0.3 对不同口音用户过于激进 | 正常词被误过滤 | ScrubConfig 可配置 + trace 面板可视化观察分布 |
| LLM 不遵循 "跳过 [uncertain:...] 词" 的指令 | 仍有误纠正 | prompt engineering 中强化指令，加 few-shot 示例 |
| Web Speech API 无 confidence 数据 | 测试页面无法验证完整流程 | 手动输入 fallback 为 confidence=1.0，功能不受影响 |
| EnrichedTranscript 序列化到 trace DB 时体积大 | 存储成本增加 | trace 写入时截断 words 数组（仅保留 < 0.7 的词） |

### 8.8 File Changes Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `adapters/types.ts` | Modify | Add `WordConfidence`, `EnrichedTranscript`, extend `ASRTranscript` |
| `adapters/asr/deepgram.adapter.ts` | Modify | Enable `words=true`, parse word-level confidence |
| `asr/enriched-transcript.ts` | **New** | `buildEnrichedTranscript()` utility |
| `pipeline/text-scrubber.ts` | **New** | `scrubTranscript()` hard filter |
| `pipeline/asr-bridge.ts` | Modify | Accumulate `ASRTranscript[]`, build `EnrichedTranscript` |
| `pipeline/session-pipeline.ts` | Modify | Pass `EnrichedTranscript` to GraphRunner |
| `agents/graph-runner.ts` | Modify | `run()` accepts `EnrichedTranscript`, calls scrubber |
| `agents/state.ts` | Modify | Add `enrichedTranscript` to `MainLineAnnotation` |
| `agents/nodes/text-evaluator.node.ts` | Modify | Inject confidence notes into prompt |
| `agents/nodes/teaching-engine.node.ts` | Modify | Include overallConfidence in context |
| `test.html` | Modify | Display confidence in trace panel |

### 8.9 Revision History

| Date | Version | Author | Changes |
|------|---------|--------|---------|
| 2026-06-06 | 3.0 | yuxi.chen | Added ASR confidence pipeline blueprint (R-040 ~ R-051) |
| 2026-06-02 | 2.0 | yuxi.chen | Added test infrastructure blueprint (R-017 ~ R-039) |
| 2026-05-29 | 1.0 | yuxi.chen | Initial blueprint |

## 9. BDD — Benchmark-Driven Development (R-052 ~ R-069)

### 9.1 Business Process Flow

#### 9.1.1 主流程：BDD 完整生命周期

```mermaid
flowchart TD
    subgraph 开发者["开发者"]
        D1["编写/修改 LangGraph Node 代码"]
    end

    subgraph 合成阶段["合成阶段：生成 Golden Cases"]
        S1["选择目标维度"]
        S2["配置合成参数<br/>CEFR × 场景 × 错误类型"]
        S3["合成引擎调用 LLM<br/>生成 Golden Cases"]
        S4["人工审核 + 标注<br/>确认 cases 质量"]
        S1 --> S2 --> S3 --> S4
    end

    subgraph 录制阶段["录制阶段：Trace 采集"]
        T1["启用 Trace 录制<br/>TRACE_ENABLED=true"]
        T2["运行对话 / 执行 Benchmark"]
        T3["每个 Node 自动录制<br/>input/output snapshot"]
        T4["聚合为 Turn/Session<br/>级 TraceRecord"]
        T1 --> T2 --> T3 --> T4
    end

    subgraph 评估阶段["评估阶段：LLM-as-Judge"]
        E1["加载 Golden Cases"]
        E2["逐 Case 执行 Node/Turn/Session"]
        E3["收集 actual output"]
        E4["调用 Judge LLM 打分<br/>4 维度 × 1-5 分"]
        E5{"score ≥ 阈值?"}
        E1 --> E2 --> E3 --> E4 --> E5
        E5 -->|Pass| E6["标记 ✓ passed"]
        E5 -->|Fail| E7["标记 ✗ failed<br/>记录 reasoning"]
    end

    subgraph 回归阶段["回归阶段：Diff 分析"]
        R1["加载上次 baseline"]
        R2["对比本次结果"]
        R3["识别 regression<br/>/ improvement / new_failed"]
        R4["生成 Regression Report"]
        R1 --> R2 --> R3 --> R4
    end

    subgraph 报告阶段["报告阶段：输出"]
        O1["生成 HTML 报告<br/>Summary + 维度明细 + Case 详情"]
        O2["CLI 输出摘要<br/>通过率 / 失败数 / 回归数"]
        O1 --> O2
    end

    D1 --> 录制阶段
    合成阶段 --> E1
    录制阶段 --> E2
    E6 --> 回归阶段
    E7 --> 回归阶段
    回归阶段 --> 报告阶段
```

#### 9.1.2 日常开发循环

```mermaid
flowchart LR
    A["改代码"] --> B["npm run bench:run"]
    B --> C{"全部 Pass?"}
    C -->|是| D["✅ 提交 PR"]
    C -->|否| E["查看失败 case<br/>+ Judge reasoning"]
    E --> A

    F["定期"] --> G["npm run bench:synthesize<br/>补充新 cases"]
    G --> H["npm run bench:report<br/>查看整体趋势"]
```

### 9.2 Data Architecture

```mermaid
flowchart LR
    subgraph CaseStore["benchmarks/cases/"]
        NC["node/<br/>grammar_evaluator.jsonl<br/>conversation_agent.jsonl<br/>..."]
        TC_STORE["turn/<br/>ielts_b1_turns.jsonl<br/>..."]
        SC_STORE["session/<br/>full_sessions.jsonl"]
    end

    subgraph TraceStore["traces/ (gitignored)"]
        TR["bench-{run-id}.jsonl<br/>每条 TraceRecord 一行"]
    end

    subgraph ReportStore["reports/ (gitignored)"]
        RP["benchmark-{timestamp}.html<br/>benchmark-{timestamp}.json"]
    end

    subgraph Engine["benchmarks/evaluator/"]
        SYN["synthesize.ts<br/>LLM → Golden Cases"]
        RUN["runner.ts<br/>Cases → Execute → Judge"]
        JDG["judge.ts<br/>LLM-as-Judge 封装"]
        CMP["comparator.ts<br/>回归检测"]
        RPT["reporter.ts<br/>HTML/JSON 报告"]
        MW["trace-middleware.ts<br/>withTrace() 高阶函数"]
    end

    NC --> RUN
    TC_STORE --> RUN
    SC_STORE --> RUN
    SYN --> NC
    SYN --> TC_STORE
    SYN --> SC_STORE
    MW --> TR
    RUN --> TR
    RUN --> JDG
    JDG --> RUN
    RUN --> CMP
    CMP --> RPT
    RPT --> RP
```

### 9.3 Trace Middleware 接入方案

```mermaid
flowchart TD
    subgraph 当前["当前 graph.ts"]
        direction LR
        N1["orchestratorNode"]
        N2["conversationAgentNode"]
        N3["guardAgentNode"]
        N4["sendResponseNode"]
        N5["pronunciationEvaluatorNode"]
        N6["grammarEvaluatorNode"]
        N7["learnerProfilingNode"]
    end

    subgraph 改造后["改造后 graph.ts"]
        direction LR
        W1["withTrace('orchestrator', orchestratorNode)"]
        W2["withTrace('conversation_agent', conversationAgentNode)"]
        W3["withTrace('guard_agent', guardAgentNode)"]
        W4["withTrace('send_response', sendResponseNode)"]
        W5["withTrace('pronunciation_evaluator', pronunciationEvaluatorNode)"]
        W6["withTrace('grammar_evaluator', grammarEvaluatorNode)"]
        W7["withTrace('learner_profiling', learnerProfilingNode)"]
    end

    N1 --> W1
    N2 --> W2
    N3 --> W3
    N4 --> W4
    N5 --> W5
    N6 --> W6
    N7 --> W7
```

**withTrace 高阶函数行为：**

```typescript
function withTrace<T extends NodeFn>(
  nodeName: string,
  nodeFn: T
): T {
  return async (state, config) => {
    if (!isTraceEnabled()) return nodeFn(state, config);

    const startTime = performance.now();
    const inputSnapshot = deepClone(state);

    try {
      const result = await nodeFn(state, config);
      const duration = performance.now() - startTime;

      traceWriter.appendStep({
        node_name: nodeName,
        input_snapshot: inputSnapshot,
        output_snapshot: result,
        duration_ms: duration,
      });

      return result;
    } catch (err) {
      // 静默降级：trace 写入失败不影响 node 执行
      console.warn(`[Trace] Failed to record ${nodeName}:`, err);
      return nodeFn(state, config);
    }
  };
}
```

### 9.4 Key Interface Definitions

```typescript
// benchmarks/types.ts

// ─── Trace ───
interface TraceStep {
  node_name: string;
  input_snapshot: Record<string, unknown>;
  output_snapshot: Record<string, unknown>;
  duration_ms: number;
  timestamp: string; // ISO 8601
}

interface TraceRecord {
  trace_id: string;           // uuid
  run_id: string;             // benchmark run identifier
  level: 'node' | 'turn' | 'session';
  session_meta: {
    sessionId: string;
    scenario: string;
    cefrLevel: string;
    currentMode: string;
  };
  steps: TraceStep[];
  started_at: string;
  ended_at: string;
}

// ─── Golden Cases ───
interface EvaluationCriterion {
  dimension: 'correctness' | 'teaching_quality' | 'robustness' | 'consistency';
  description: string;
  min_score: number;          // 1-5, default 3
}

interface NodeCase {
  case_id: string;
  version: string;
  node: string;
  input_snapshot: Record<string, unknown>;
  expected_output: Record<string, unknown>;
  criteria: EvaluationCriterion[];
  generated_at: string;
  generation_params: Record<string, unknown>;
}

interface TurnCase {
  case_id: string;
  version: string;
  scenario: string;
  cefr: string;
  user_input: string;
  conversation_history?: Array<{ role: string; text: string }>;
  expected_response_criteria: EvaluationCriterion[];
  expected_grammar_errors?: Array<{ type: string; original: string }>;
  expected_guard_result: 'pass' | 'fail';
  generated_at: string;
  generation_params: Record<string, unknown>;
}

interface SessionCase {
  case_id: string;
  version: string;
  scenario: string;
  cefr: string;
  turns: TurnCase[];
  expected_profile_updates: {
    known_vocab?: string[];
    weakGrammar?: Array<{ type: string; count: number }>;
  };
  session_level_criteria: EvaluationCriterion[];
  generated_at: string;
  generation_params: Record<string, unknown>;
}

type GoldenCase = NodeCase | TurnCase | SessionCase;

// ─── Judge ───
interface JudgeResult {
  case_id: string;
  dimension: string;
  score: number;              // 1-5
  reasoning: string;
  passed: boolean;
  judge_model: string;
  judge_latency_ms: number;
}

interface BenchmarkCaseResult {
  case_id: string;
  case_version: string;
  passed: boolean;
  judge_results: JudgeResult[];
  trace_id: string;
  total_duration_ms: number;
  error?: string;
}

interface BenchmarkResult {
  run_id: string;
  started_at: string;
  ended_at: string;
  total_cases: number;
  passed: number;
  failed: number;
  pass_rate: number;
  results: BenchmarkCaseResult[];
  summary: {
    by_dimension: Record<string, { avg_score: number; pass_rate: number }>;
    by_level: Record<string, { total: number; passed: number }>;
  };
}

// ─── Regression ───
interface RegressionItem {
  case_id: string;
  type: 'regressed' | 'improved' | 'new_failed' | 'new_passed';
  baseline_score?: number;
  current_score?: number;
  delta: number;
  dimension: string;
}

interface RegressionReport {
  baseline_run_id: string;
  current_run_id: string;
  total_changes: number;
  regressed: RegressionItem[];
  improved: RegressionItem[];
  new_failed: RegressionItem[];
  new_passed: RegressionItem[];
  summary: {
    baseline_pass_rate: number;
    current_pass_rate: number;
    pass_rate_delta: number;
  };
}
```

### 9.5 Directory Structure

```
demo/
├── benchmarks/                          # ★ BDD 框架
│   ├── types.ts                         # TraceRecord, GoldenCase, JudgeResult 等类型
│   ├── config.ts                        # 默认配置（阈值、并发数、judge model）
│   ├── trace/
│   │   ├── trace-writer.ts              # JSONL 追加写入器
│   │   ├── trace-reader.ts              # JSONL 读取 + 过滤查询
│   │   └── trace-middleware.ts          # withTrace() 高阶函数
│   ├── cases/                           # Golden cases（gitignored 生成物）
│   │   ├── node/
│   │   │   ├── grammar_evaluator.jsonl
│   │   │   ├── conversation_agent.jsonl
│   │   │   ├── guard_agent.jsonl
│   │   │   └── ...
│   │   ├── turn/
│   │   │   └── *.jsonl
│   │   └── session/
│   │       └── *.jsonl
│   ├── synthesize/
│   │   ├── prompts/                     # 合成 prompt 模板
│   │   │   ├── node-level.ts
│   │   │   ├── turn-level.ts
│   │   │   ├── session-level.ts
│   │   │   └── robustness.ts
│   │   └── synthesize-engine.ts         # 合成引擎主逻辑
│   ├── evaluator/
│   │   ├── judge.ts                     # LLM-as-Judge 封装
│   │   ├── rubrics.ts                   # 4 维度评分标准定义
│   │   ├── runner.ts                    # Benchmark Runner 执行器
│   │   ├── comparator.ts               # 回归检测器
│   │   └── reporter.ts                  # HTML/JSON 报告生成器
│   ├── traces/                          # Trace 输出（gitignored）
│   ├── reports/                         # 评估报告（gitignored）
│   ├── cli.ts                           # CLI 入口
│   └── __tests__/                       # 框架自身测试
│       ├── trace-writer.test.ts
│       ├── trace-reader.test.ts
│       ├── judge.test.ts
│       ├── runner.test.ts
│       └── comparator.test.ts
├── src/
│   └── lib/
│       └── agents/
│           └── graph.ts                 # 接入 withTrace 中间件（R-055）
```

### 9.6 Scope & Boundaries

**In Scope:**
- Trace 录制层：withTrace 中间件 + JSONL Writer/Reader（Node/Turn/Session 三层）
- Golden Case 合成器：LLM 驱动的参数化 case 生成（CEFR × 场景 × 错误类型 × 鲁棒性）
- 离线评估引擎：LLM-as-Judge 打分（4 维度 × 1-5 分制）
- 回归检测：两次运行的 diff 分析（regressed/improved/new_failed）
- HTML 评估报告生成（遵循公司文档模板）
- CLI 工具（bench:run / bench:report / bench:compare / bench:synthesize）
- BDD 框架自身单元测试

**Out of Scope (Non-Goals):**
- 不做实时在线评估（不影响线上对话延迟）
- 不接入外部 observability 平台（LangSmith/Langfuse）
- 不评估 ASR/TTS 管道性能（仅评估 AI 逻辑层）
- 不替代现有 Vitest 单元测试（BDD 是补充层）
- 不做 LLM prompt 自动优化（仅评估，不迭代 prompt）
- 不做 A/B 测试框架（单次 benchmark 运行，不做分流）

### 9.7 Technical Standards

| 项目 | 选型 | 原因 |
|------|------|------|
| Trace 存储 | JSONL 文件 | 流式追加、易处理、不依赖 DB |
| Golden Cases 存储 | JSONL 文件 | 与 trace 一致，便于版本对比 |
| Judge LLM | DeepSeek（默认）/ GPT-4o（备选） | DeepSeek 成本低，GPT-4o 做交叉验证 |
| 并发控制 | p-limit | 轻量级，防止 LLM API 限流 |
| 报告模板 | 公司 HTML 模板 | 统一风格 |
| 运行环境 | Node.js CLI (tsx) | 离线运行，不依赖 Next.js 服务 |
| 测试集成 | Vitest | 与现有测试框架一致 |

### 9.8 Design Decisions

| Decision | Rationale | Alternatives Considered |
|---|---|---|
| JSONL 而非 JSON 数组存储 trace | 流式追加无锁、单条损坏不影响其他、支持超大文件 | JSON 数组（需整体读写，不适合大量 trace） |
| withTrace 高阶函数包裹 node | 无侵入式，业务代码零修改；TRACE_ENABLED 控制开关 | LangGraph callbacks（不够灵活）；修改 node 内部代码（侵入性高） |
| DeepSeek 作为默认 Judge | 项目已有适配器，成本低；评估不需要最强推理 | GPT-4o（更贵但更稳定）；Claude（无现有适配器） |
| 4 维度独立评分而非总分 | 每个维度可独立追踪趋势，定位问题更精准 | 单一总分（无法区分是教学质量下降还是鲁棒性下降） |
| 离线评估而非在线 | 不影响线上延迟；可批量跑 regression；CI/CD 友好 | 在线评估（每次对话都调 Judge LLM，成本高） |
| Golden cases 用 LLM 合成 | 快速覆盖大量场景组合；成本低；可参数化控制 | 手工编写（慢但质量高）；真实录制（依赖运行环境） |

### 9.9 Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| LLM-as-Judge 评分不稳定 | 同一 case 多次评分结果波动 | 每个 case 评分 ≥ 3 分即 pass，容忍 1 分波动；关键 case 多次取均值 |
| LLM 合成的 golden cases 质量不佳 | 基准不准确导致误判 | 人工审核环节；合成后 dry-run 验证 |
| DeepSeek API 限流影响 benchmark 运行 | 批量评估中断 | p-limit 并发控制（默认 3）；支持 GPT-4o fallback |
| Trace 文件增长过快 | 磁盘空间不足 | 自动清理 30 天前的 trace；压缩归档 |
| withTrace 包裹影响 node 性能 | 对话延迟增加 | < 5ms 额外开销设计；TRACE_ENABLED 默认 false（仅 benchmark 时开启） |
| Golden cases 与实际系统行为不匹配 | 系统升级后旧 cases 失效 | 每个 case 带 version 标签；定期重新合成 |

### 9.10 File Changes Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `benchmarks/types.ts` | **New** | TraceRecord, GoldenCase, JudgeResult 等核心类型 |
| `benchmarks/config.ts` | **New** | 默认配置（阈值、并发数、judge model） |
| `benchmarks/trace/trace-writer.ts` | **New** | JSONL 追加写入器 |
| `benchmarks/trace/trace-reader.ts` | **New** | JSONL 读取 + 过滤查询 |
| `benchmarks/trace/trace-middleware.ts` | **New** | withTrace() 高阶函数 |
| `benchmarks/synthesize/prompts/*.ts` | **New** | 4 类合成 prompt 模板 |
| `benchmarks/synthesize/synthesize-engine.ts` | **New** | 合成引擎主逻辑 |
| `benchmarks/evaluator/judge.ts` | **New** | LLM-as-Judge 封装 |
| `benchmarks/evaluator/rubrics.ts` | **New** | 4 维度评分标准定义 |
| `benchmarks/evaluator/runner.ts` | **New** | Benchmark Runner 执行器 |
| `benchmarks/evaluator/comparator.ts` | **New** | 回归检测器 |
| `benchmarks/evaluator/reporter.ts` | **New** | HTML/JSON 报告生成器 |
| `benchmarks/cli.ts` | **New** | CLI 入口 |
| `benchmarks/__tests__/*.test.ts` | **New** | 框架自身测试 |
| `src/lib/agents/graph.ts` | **Modify** | 7 个 node 接入 withTrace 中间件 |
| `demo/.gitignore` | **Modify** | 添加 benchmarks/traces/, benchmarks/reports/, benchmarks/cases/ |
| `demo/package.json` | **Modify** | 添加 bench:run, bench:report, bench:compare, bench:synthesize scripts |

### 9.11 Revision History

| Date | Version | Author | Changes |
|------|---------|--------|---------|
| 2026-06-06 | 5.0 | yuxi.chen | Added ASR code-switching optimization blueprint (R-070 ~ R-080) |
| 2026-06-06 | 4.0 | yuxi.chen | Added BDD benchmark-driven development blueprint (R-052 ~ R-069) |
| 2026-06-06 | 3.0 | yuxi.chen | Added ASR confidence pipeline blueprint (R-040 ~ R-051) |
| 2026-06-02 | 2.0 | yuxi.chen | Added test infrastructure blueprint (R-017 ~ R-039) |
| 2026-05-29 | 1.0 | yuxi.chen | Initial blueprint |

---

## 10. ASR 中英混合识别优化 (R-070 ~ R-080)

### 10.1 Business Process Flow

#### 10.1.1 当前问题流程

```mermaid
flowchart TB
    P1["用户说英语句子中夹杂中文词<br/>例：I want to sit in the middle, it is more 宽敞"] --> P2["ASR 配置 language=en"]
    P2 --> P3["中文词被强行音译为英文<br/>宽敞 → Quantum / Contra"]
    P3 --> P4["系统收到纯英文但错误的文本<br/>无法检测 code-switch"]
    P4 --> P5["教学引擎无法帮助用户<br/>学习缺失的英文词汇"]

    style P1 fill:#f9f,stroke:#333
    style P3 fill:#f66,stroke:#333,color:#fff
    style P5 fill:#f66,stroke:#333,color:#fff
```

#### 10.1.2 优化后流程

```mermaid
flowchart TB
    U1["用户说英语句子中夹杂中文词<br/>例：I want to sit in the middle, it is more 宽敞"] --> U2{"选择 ASR Provider<br/>(ASR_PROVIDER)"}
    U2 -->|"deepgram<br/>(language=multi)"| U3A["Deepgram 多语言模式<br/>自动识别中英文"]
    U2 -->|"paraformer<br/>(百炼原生中英混合)"| U3B["Paraformer 中英混合模型<br/>天然支持中英混说"]
    U3A --> U4["中文词保留为汉字<br/>it is more 宽敞"]
    U3B --> U4
    U4 --> U5["Code-Switch 检测器<br/>CJK 正则检测到 '宽敞'"]
    U5 --> U6["教学策略触发<br/>quick_swap / model_first"]
    U6 --> U7["AI 教用户英文表达<br/>'宽敞 means spacious'"]

    style U1 fill:#f9f,stroke:#333
    style U4 fill:#6f6,stroke:#333
    style U7 fill:#6f6,stroke:#333
```

#### 10.1.3 ASR Provider 切换架构

```mermaid
flowchart LR
    ENV["ASR_PROVIDER<br/>环境变量<br/>deepgram | paraformer"] --> FACTORY["Provider Factory<br/>getASR()"]
    FACTORY -->|deepgram| DG["DeepgramAdapter<br/>language=multi<br/>endpointing=100"]
    FACTORY -->|paraformer| PF["ParaformerAdapter<br/>百炼 DashScope WS<br/>paraformer-realtime-v2"]
    DG --> BRIDGE["ASRBridge<br/>依赖注入 ASRProvider"]
    PF --> BRIDGE
    BRIDGE --> PIPE["SessionPipeline<br/>EnrichedTranscript"]
    PIPE --> SCRUB["TextScrubber<br/>confidence filter"]
    SCRUB --> CS["CodeSwitchDetector<br/>CJK detection"]
    CS --> GRAPH["GraphRunner<br/>teaching pipeline"]
```

### 10.2 Scope & Boundaries

#### In Scope

| Item | Description |
|------|-------------|
| Deepgram multi 配置 | `language=en` → `language=multi` + `endpointing=100`，MVP Server + Demo 前端 |
| 百炼 Paraformer 适配器 | 新建 `ParaformerAdapter`，WebSocket 流式连接百炼 DashScope API |
| ASR Factory 切换 | `getASR()` 根据 `ASR_PROVIDER` 环境变量选择 Deepgram 或 Paraformer |
| ASRBridge 解耦 | 构造函数接受 `ASRProvider` 实例，不再直接 `new DeepgramAdapter()` |
| 中英混合验证 | 验证两种 ASR 在中英混合场景下的识别质量 |
| 后置处理兼容 | 验证 `code-switch.ts` 和 `text-scrubber.ts` 与新 ASR 输出的兼容性 |

#### Out of Scope (Non-Goals)

| Non-Goal | Reason |
|----------|--------|
| 替换 LLM / TTS 模块 | 本次仅优化 ASR 层，不涉及其他模块 |
| 改变音频采集/传输方式 | 保持 16kHz mono 16-bit PCM，无变更 |
| 修改教学策略逻辑 | quick_swap/model_first/explain_then_model 不变 |
| ASR 私有化部署 | 当前阶段使用云端 API |
| FunASR 本地部署 | 开源版需要 GPU，不适合 MVP 阶段 |
| LiveKit 集成层变更 | LiveKit 当前仅用于连接状态展示，不影响 ASR 路径 |
| 限定 Deepgram 语言范围 | Deepgram 尚未支持 language=multi 的语言子集限定 |
| 自动 ASR Provider 切换/fallback | 不做自动降级，由运维手动切换 |

### 10.3 Technical Standards

| Standard | Specification |
|----------|---------------|
| Language | TypeScript strict mode |
| ASR Interface | `ASRProvider` 接口保持不变（向后兼容） |
| Audio Format | 16kHz, mono, 16-bit PCM (linear16) |
| Deepgram Protocol | WebSocket `wss://api.deepgram.com/v1/listen` |
| Paraformer Protocol | DashScope WebSocket `wss://dashscope.aliyuncs.com/api-ws/v1/inference` |
| Paraformer Auth | `Authorization: Bearer <DASHSCOPE_API_KEY>` |
| Paraformer Model | `paraformer-realtime-v2` |

### 10.4 Design Decisions

| # | Decision | Rationale | Alternatives Considered |
|---|----------|-----------|------------------------|
| D-1 | Deepgram `endpointing=100` | Deepgram 官方推荐值用于 code-switching 场景，更快切分句子 | 默认 endpointing (300ms)：停顿检测太慢，不适合频繁切语言 |
| D-2 | `ASR_PROVIDER` 环境变量切换 | 简单直接，运维友好，无需配置文件 | 配置文件：复杂度高；API 参数：增加调用复杂度 |
| D-3 | ASRBridge 构造函数依赖注入 | 解耦 ASRBridge 和具体 Adapter，便于测试和扩展 | Factory 内部切换：ASRBridge 仍需知道 Provider 来源 |
| D-4 | Paraformer 直接 WebSocket 对接 | DashScope 官方 SDK 仅 Java/Python，Node.js 需直接 WebSocket | 封装 Python 微服务：增加架构复杂度，延迟更高 |
| D-5 | Demo 前端 Paraformer 适配器 P1 | Demo 主要用于验证效果，MVP Server 优先 | 同时 P0：Demo 前端 Paraformer 需要浏览器 CORS 支持百炼 API |
| D-6 | 默认 ASR_PROVIDER=deepgram | 向后兼容，现有部署无需变更 | 默认 paraformer：破坏向后兼容，需要 DASHSCOPE_API_KEY |

### 10.5 Paraformer WebSocket Protocol

DashScope Paraformer 实时语音识别采用以下 WebSocket 交互流程：

```
Client                              Server
  │                                    │
  │─── WebSocket Connect ─────────────>│  (Authorization: Bearer <key>)
  │<── Connection Established ─────────│
  │                                    │
  │─── run-task (JSON) ───────────────>│  {model, parameters, input}
  │<── task-started (JSON) ────────────│  {task_id, task_status}
  │                                    │
  │─── Audio Chunk (Binary) ──────────>│  PCM 16kHz mono 16bit
  │─── Audio Chunk (Binary) ──────────>│
  │<── result-generated (JSON) ────────│  {transcript, interim/final, confidence}
  │─── Audio Chunk (Binary) ──────────>│
  │<── result-generated (JSON) ────────│
  │         ...                        │
  │                                    │
  │─── finish-task (JSON) ────────────>│
  │<── task-finished (JSON) ───────────│
  │                                    │
  │─── WebSocket Close ───────────────>│
```

**run-task 指令结构（关键字段）：**
```json
{
  "header": {
    "action": "run-task",
    "task_id": "<uuid>",
    "streaming": "duplex"
  },
  "payload": {
    "model": "paraformer-realtime-v2",
    "parameters": {
      "sample_rate": 16000,
      "format": "pcm",
      "enable_intermediate_result": true,
      "enable_punctuation_prediction": true,
      "enable_inverse_text_normalization": true
    },
    "input": {}
  }
}
```

**result-generated 响应结构（关键字段）：**
```json
{
  "header": {
    "action": "result-generated",
    "task_id": "<uuid>",
    "event": "result-generated"
  },
  "payload": {
    "output": {
      "sentence": {
        "text": "I want to sit in the middle 宽敞",
        "begin_time": 0,
        "end_time": 3200,
        "confidence": 0.85,
        "words": [
          {"text": "I", "begin_time": 0, "end_time": 200, "confidence": 0.95},
          {"text": "want", "begin_time": 200, "end_time": 400, "confidence": 0.92}
        ],
        "status": 1
      }
    }
  }
}
```

> `sentence.status`: `0` = 中间结果（interim），`1` = 最终结果（final）

### 10.6 Risks & Mitigations

| # | Risk | Impact | Mitigation |
|---|------|--------|------------|
| R-1 | Deepgram `language=multi` 英文识别质量下降 | High | TC 验证纯英文音频质量不下降；如有退化，可通过 `ASR_PROVIDER=paraformer` 切换 |
| R-2 | Deepgram `language=multi` 无法限定语言范围 | Low | 后处理层 code-switch.ts 检测 CJK；实际场景中用户发音只会是中/英文 |
| R-3 | Paraformer WebSocket API 协议变更 | Medium | 基于官方文档实现；封装协议解析层便于适配 |
| R-4 | Paraformer 响应格式与 ASRTranscript 不完全匹配 | Medium | 适配器层做格式转换，保证对外输出标准 ASRTranscript |
| R-5 | 百炼 API CORS 限制（Demo 前端直连） | Medium | Demo Paraformer 适配器降为 P1；可通过 Server 代理解决 |
| R-6 | `language=multi` 模式 endpointing 行为变化 | Low | `endpointing=100` 是 Deepgram 推荐值；如效果不佳可调整 |

### 10.7 Files to Modify/Create

| File | Action | Description |
|------|--------|-------------|
| `mvp/server/src/adapters/types.ts` | **Modify** | `ASRConfig` 新增 `endpointing?: number` 字段 |
| `mvp/server/src/adapters/asr/deepgram.adapter.ts` | **Modify** | 添加 `endpointing` 参数到 WebSocket URL |
| `mvp/server/src/pipeline/asr-bridge.ts` | **Modify** | `language` → `"multi"`；构造函数接受 `ASRProvider`；移除 `DeepgramAdapter` import |
| `mvp/server/src/pipeline/session-pipeline.ts` | **Modify** | 通过 Factory 获取 `ASRProvider` 并传入 `ASRBridge` |
| `mvp/server/src/adapters/factory.ts` | **Modify** | `getASR()` 根据 `ASR_PROVIDER` 选择 Provider |
| `mvp/server/src/adapters/asr/paraformer.adapter.ts` | **New** | Paraformer 实时语音识别适配器 |
| `mvp/server/.env.example` | **Modify** | 添加 `DASHSCOPE_API_KEY` 和 `ASR_PROVIDER` |
| `demo/src/lib/adapters/deepgram.adapter.ts` | **Modify** | 默认 `language` → `"multi"`；添加 `endpointing` 参数 |
| `demo/src/lib/pipeline/asr-stream.ts` | **Modify** | 默认 `language` → `"multi"` |
| `demo/src/lib/adapters/paraformer.adapter.ts` | **New** | Demo 前端 Paraformer 适配器 |
| `demo/src/lib/pipeline/asr-stream.ts` | **Modify** | 支持 `provider` 选项 |

---

*Tracked by DevFlow. Do not edit manually.*
