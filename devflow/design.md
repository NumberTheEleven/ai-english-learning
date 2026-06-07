# Design Specification

> Generated: 2026-06-07
> Source: /devflow:blueprint (Project Cleanup + Web MVP Rewrite)
> Based on: devflow/requirements.md (R-143 ~ R-151)
> Previous blueprints: R-093~R-108, R-109~R-113, R-118~R-126, R-127~R-130, R-131~R-142 (archived below)

---

# Phase: 项目精简 + Web 客户端重写 (R-143 ~ R-151)

## Business Process Flow

```mermaid
flowchart TD
    subgraph 首次访问["用户首次访问"]
        OPEN[用户打开 Web 页面]
        OPEN --> NICKNAME[输入昵称]
        NICKNAME --> START[进入首页]
    end

    subgraph 会话开始["开始练习"]
        START --> SCENE[浏览场景卡片]
        SCENE --> PICK[选择场景 + CEFR 级别]
        PICK --> CREATE[POST /sessions 创建会话]
        CREATE --> CHAT[进入对话页]
    end

    subgraph 语音对话循环["AI 口语陪练主循环"]
        CHAT --> WS[WebSocket 连接 ws://host/ws?sessionId=N]
        WS --> OPENING[AI 播放开场白 TTS]
        OPENING --> LISTEN[麦克风就绪 / VAD 监听]

        LISTEN --> SPEAK[用户说话]
        SPEAK --> ASR[实时语音识别 interim 字幕]
        ASR --> FINAL[静默 ≥2s → finalized 提交]
        FINAL --> THINKING[AI 思考中...]
        THINKING --> REPLY[AI 文字回复 + 语法纠错]
        REPLY --> TTS[AI 语音播放]
        TTS --> LISTEN

        TTS -->|用户开口打断 VAD| LISTEN
        TTS -->|点击打断按钮| LISTEN
    end

    subgraph 文字兜底["文字输入兜底"]
        LISTEN -->|输入文字| TEXT_SEND[发送文本跳过 ASR]
        TEXT_SEND --> THINKING
    end

    subgraph 会话结束["结束"]
        LISTEN --> END[用户点击结束]
        END --> REPORT[查看纠错汇总]
        REPORT --> AGAIN{再来一轮?}
        AGAIN -->|是| SCENE
        AGAIN -->|否| SCENE
    end
```

## Scope & Boundaries

### In Scope

**服务端精简:**
- 删除 `mvp/server/src/livekit/` 整个目录
- 删除 `mvp/client/` Expo 项目整个目录
- 删除 `mvp/web/` Vite 项目整个目录
- 删除 server.ts 中所有 LiveKit 相关的 import 和路由
- 删除 package.json 中 LiveKit 相关依赖
- 删除 `mvp/livekit-bin/`, `mvp/livekit-server.z*` 等 LiveKit 二进制文件
- 删除 `mvp/docker-compose.yml` (含 LiveKit 服务)

**Web 客户端重写:**
- 新建 `mvp/server/chat.html` — 用户向 AI 口语陪练页面
- 对标 `/test` 页面的核心功能，去掉调试面板
- 场景选择 + CEFR 筛选
- 语音对话循环（WebSocket audio_chunk + VAD）
- 实时 interim 字幕
- 语法纠错展示
- 文字输入兜底
- 打断按钮 + 服务端 VAD 自动打断
- TTS 播放
- 会话结束报告

**保留不变:**
- `/test` 和 `/trace` 页面（开发调试用，不暴露给用户）
- 所有 adapters/ agents/ pipeline/ prompts/ session/ db/ ws/ 模块
- BDD benchmark 框架
- 现有 HTTP API（/scenarios, /sessions, /users/anonymous 等）
- WebSocket 协议（audio_chunk, transcript, tts_audio, text_response, barge_in 等）

### Out of Scope (Non-Goals)

- 不实现 LiveKit/WebRTC 语音通道
- 不实现 Expo 移动客户端
- 不实现学习进度页（统计图表、趋势图）
- 不实现设置页
- 不实现 CEFR 定级测试
- 不实现多用户 SessionPool 并发
- 不实现会话 DB 持久化
- 不实现话题推荐引擎
- 不实现教学策略优化
- 不新增 Agent 节点
- 不修改 LangGraph pipeline 架构
- 不做 Docker/CI/CD 部署配置

## Technical Standards

| 维度 | 标准 |
|------|------|
| 后端语言 | TypeScript (strict mode) |
| 后端框架 | Hono (HTTP) + ws (WebSocket) |
| AI Pipeline | LangGraph StateGraph (保持不变) |
| 数据库 | PostgreSQL + Drizzle ORM (schema 不变) |
| 客户端 | 纯 HTML + vanilla JS + CSS（与 /test 页面同模式） |
| 客户端位置 | `mvp/server/chat.html`，由 Hono GET /chat 提供服务 |
| 音频 | 16kHz PCM s16le mono (ASR 上行), MP3 base64 (TTS 下行) |
| 样式 | 独立 CSS，用户向设计，不含调试/技术元素 |

## Design Decisions

| 决策 | 选择 | 理由 | 备选 |
|------|------|------|------|
| 客户端技术 | 纯 HTML+JS+CSS，服务端直接 serve | 与 /test 同模式，零构建工具链，无依赖 | React+Vite（需构建，增加复杂度） |
| 客户端位置 | `mvp/server/chat.html` | 与 test.html 同级，复用 server.ts 的文件服务模式 | 独立 mvp/web/ 目录（已被证明不可用） |
| 服务端清理策略 | 直接删除文件，不保留兼容层 | 用户确认 LiveKit/Expo/Vite-Web 均不可用，无需过渡 | 渐进式废弃标记 |
| TTS 协议 | MP3 base64 (tts_audio)，非 PCM 流 (tts_stream) | 服务端 TTSBridge 实际发送的是 MP3，对齐现有实现 | PCM 流式（需改服务端） |
| VAD 方案 | 服务端 VAD（复用 ASRBridge 音频通道） | 已在 /test 页面验证，不需要客户端额外实现 | 客户端 VAD（/test 页面有两阶段 VAD） |
| 场景选择 | 复用 GET /scenarios + POST /sessions API | API 已验证可用，无需新增 | 新建专用 API |

## Architecture

### 精简后的项目结构

```
ai-english-learning/
├── mvp/
│   ├── server/               # 唯一运行的服务
│   │   ├── src/
│   │   │   ├── adapters/     # ASR/LLM/TTS/Pronunciation 适配器
│   │   │   ├── agents/       # LangGraph nodes + graph + runner
│   │   │   ├── pipeline/     # ASRBridge, TTSBridge, SessionPipeline
│   │   │   ├── prompts/      # LLM system prompt 模板
│   │   │   ├── session/      # SessionPool, session-init, session-report
│   │   │   ├── agenda/       # Scenario loader
│   │   │   ├── db/           # Drizzle schema + seed
│   │   │   ├── ws/           # WebSocket manager + protocol
│   │   │   ├── placement/    # CEFR placement test handler
│   │   │   ├── lib/          # 工具库 (cefr, scoring, etc.)
│   │   │   ├── utils/        # 工具函数 (code-switch)
│   │   │   └── server.ts     # Hono 主入口
│   │   ├── test.html         # 开发者测试控制台 (保留)
│   │   ├── trace.html        # Trace 可视化页面 (保留)
│   │   ├── chat.html         # ★ 新建: 用户向 AI 口语陪练页面
│   │   └── package.json
│   └── shared/               # 共享类型定义
├── benchmarks/               # BDD 评测框架
├── devflow/                  # 需求/方案/任务/测试跟踪
└── package.json              # 根 workspace
```

### 删除的内容

```
mvp/client/                   # ✗ Expo 客户端（协议不对齐，不可用）
mvp/web/                      # ✗ Vite Web 客户端（LiveKit 不可用，缺失功能）
mvp/server/src/livekit/       # ✗ LiveKit 集成（从未跑通）
mvp/livekit-bin/              # ✗ LiveKit 二进制文件
mvp/livekit-server.z*         # ✗ LiveKit 服务器压缩包
mvp/docker-compose.yml        # ✗ Docker Compose（含 LiveKit 服务）
```

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| 删除 LiveKit 后 server.ts import 报错 | High — 服务无法启动 | 逐个删除 import，确保编译通过后再删文件 |
| chat.html 开发期间 /test 页面被破坏 | Medium — 失去调试能力 | chat.html 是独立文件，不修改 test.html |
| WebSocket 协议客户端对齐出错 | Medium — 语音对话不通 | 参考 /test 页面已验证的消息类型，优先用 HTTP API 测试 |
| 纯 HTML 客户端代码膨胀 | Low — /test 页面已 2000+ 行 | 按功能拆分为独立 JS 文件（如 chat-audio.js, chat-ui.js） |

---

---

# (Archived Blueprints)

> Previous design specifications for completed phases are preserved below for reference.

## R-093 ~ R-108 (TTS Interruption + Topic Recommendation + Demo Cleanup)

### Business Process Flow

## Business Process Flow

### Flow 1: TTS 打断 + 未传达内容追踪

```mermaid
flowchart TD
    subgraph 正常流程["正常对话流程"]
        U1[用户说话] --> ASR[ASR 语音识别]
        ASR --> FINAL[≥800ms 静默 / 转写文本确定]
        FINAL --> GRAPH[LangGraph AI 处理]
        GRAPH --> TTS[TTS 语音合成播放]
        TTS --> U1
    end

    subgraph 打断流程["打断流程（两个触发源）"]
        TTS -->|播放中...| CHECK{触发打断?}
        U2[用户开口说话 / RMS 超过阈值 ≥200ms] --> CHECK
        BTN[用户点击打断按钮 / barge_in 消息] --> CHECK
        CHECK -->|是| INTERRUPT[TTSBridge.interrupt]
    end

    subgraph 打断策略["3 级打断策略"]
        INTERRUPT --> PROGRESS{播放进度?}
        PROGRESS -->|小于 30%| IMM[立即停止]
        PROGRESS -->|30-70%| WAIT[等待 300ms 后停止]
        PROGRESS -->|大于 70%| FINSH[说完当前句]
    end

    subgraph 传达追踪["未传达内容追踪"]
        IMM --> TRACK[记录 PlaybackResult]
        WAIT --> TRACK
        FINSH --> TRACK
        TRACK --> STATUS[生成 DeliveryStatus]
        STATUS --> HIST[写入 ConversationTurn]
        HIST --> PROMPT[后续轮次 LLM Prompt 注入 Unheard Warning]
    end

    subgraph 打断后行为["打断后行为"]
        TRACK --> NOTIFY[WebSocket 通知客户端 tts_interrupted 消息]
        NOTIFY --> ASR2[ASR 继续运行捕获用户新发言]
        ASR2 --> FINAL
    end
```

### Flow 2: 自适应话题推荐 + 知识画像

```mermaid
flowchart TD
    subgraph 会话启动["会话初始化"]
        ENTER[用户进入场景] --> LOAD[加载 LearnerProfile]
        LOAD --> CHECK{用户有画像?}
        CHECK -->|新用户| RANDOM[随机选 difficulty 2-3 的话题]
        CHECK -->|有画像| ENGINE[推荐引擎 topic-recommender]
    end

    subgraph 推荐算法["自适应推荐算法"]
        ENGINE --> SCORE{加权评分}
        SCORE --> W1[未练习过的话题 / 权重 +50%]
        SCORE --> W2[lastPracticedAt 越久 / 权重越高]
        SCORE --> W3[masteryLevel 越低 / 权重越高]
        SCORE --> W4[heardRatio 小于 0.8 / 重新推荐]
        W1 --> RANK[排序选取 Top-1]
        W2 --> RANK
        W3 --> RANK
        W4 --> RANK
    end

    subgraph 开场生成["开场白生成"]
        RANK --> TOPIC[选定话题 + reason]
        TOPIC --> INJECT[注入 conversation-tutor objective + sampleOpening + vocabulary]
        INJECT --> OPENING[AI 动态生成开场白 / CEFR + AI 角色]
        OPENING --> TTS_PLAY[TTS 播放]
    end

    subgraph 会话结束["会话结束更新画像"]
        TTS_PLAY --> CONV[多轮对话...]
        CONV --> WRAP[wrapup 阶段]
        WRAP --> EVAL[评估本轮表现]
        EVAL --> UPDATE[更新 topicProfile]
        UPDATE --> INSERT[写入 topic_history]
    end
```

### Flow 3: Demo 清理

```mermaid
flowchart LR
    DEL[删除 demo/ 目录] --> PKG[清理根 package.json workspaces]
    PKG --> SHARED[清理 mvp/shared demo 引用]
    SHARED --> INSTALL[npm install 验证]
    INSTALL --> BUILD[npm run build 验证]
```

## Scope & Boundaries

### In Scope

**Feature 1: TTS 打断 + 未传达追踪**
- TTSBridge 句子级播放追踪（heardSentences / unheardSentences）
- 服务端音频 VAD 自动打断（RMS + 持续时间双重过滤）
- DeliveryStatus 模型定义与传播
- ConversationTurn 扩展 deliveryStatus 字段
- LLM prompt 注入未传达警告段落
- WebSocket tts_interrupted 通知协议
- barge_in reason 链路完整传递

**Feature 2: 话题推荐 + 知识画像**
- topics 表设计 + Drizzle schema + migration
- 6 个场景 × 15-20 个话题数据填充 + seed 脚本
- learnerProfiles topicProfile JSONB 字段扩展
- topic_history 表设计 + migration
- topic-recommender 推荐引擎（加权评分算法）
- SessionPipeline 初始化集成推荐引擎
- 动态开场白生成（prompt 注入）
- 会话结束画像更新

**Feature 3: Demo 清理**
- 删除 demo/ 目录
- 清理 workspace 配置
- 验证 MVP Server 构建正常

### Out of Scope (Non-Goals)

- 不实现课程管理后台 UI
- 不实现话题编辑/CRUD 管理界面
- 不修改 MVP Server 与客户端的 WebSocket 握手/认证流程
- 不实现多用户协同学习功能
- 不实现前端打断 UI（前端由独立团队开发，通过 WebSocket 协议对接）
- 不迁移 Demo 的 LiveKit 基础设施

## Technical Standards

- **Language:** TypeScript (strict mode)
- **Runtime:** Node.js 22+
- **Framework:** Hono (HTTP) + ws (WebSocket)
- **Database:** PostgreSQL + Drizzle ORM
- **AI:** LangGraph (state graph)
- **Audio:** 16kHz upstream (ASR) / 24kHz downstream (TTS), PCM s16le
- **Code conventions:** 
  - 无注释（除非 WHY 非显而易见）
  - 函数优先于类方法
  - 接口优先于 type alias
  - 所有新增导出需有单元测试
- **Migration:** Drizzle Kit 生成 SQL migration 文件

## Design Decisions

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| TTSBridge.speak() 返回 PlaybackResult 而非 emit event | 同步返回结果更简单，调用方（session-pipeline）直接拿到结果后处理，不需要事件总线 | EventEmitter 模式：增加复杂度和异步时序问题 |
| 服务端 VAD 复用 ASRBridge 音频通道 | ASRBridge 在 TTS 播放期间已持续接收音频，不需要建独立 VAD 模块 | 独立 VAD 模块：增加代码量和维护成本，需要额外音频路由 |
| DeliveryStatus 作为 ConversationTurn 可选字段 | 历史数据兼容，手动文本输入没有 TTS 播放，不需要状态 | 新建独立 delivery_records 表：过度设计，查询复杂度高 |
| 话题推荐用加权评分而非 ML 模型 | 需求明确表示需要自适应推荐，加权评分可解释、可调节，满足 MVP 需求 | ML 模型：需要训练数据、部署成本高、不透明 |
| topics 独立表而非嵌入 scenarios JSONB | 话题是一个独立领域实体，需要外键关联和独立 CRUD，JSONB 无法满足 | scenarios JSONB 扩展：查询和更新困难，无法建 FK |
| 在现有 learnerProfiles 扩展 JSONB 字段 | 话题画像是画像的一部分，避免表膨胀 | 新建 learner_topic_profiles 表：关联查询增多，与现有 JSONB 模式不一致 |

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| 服务端 VAD 误触发（环境噪声被当作语音） | 用户正常听 AI 说话时被错误打断 | RMS 阈值 + 200ms 最小持续时间双重过滤；可通过环境变量调整阈值 |
| TTSBridge 在 speak() 中间被打断时返回的 PlaybackResult 句子拆分不准确 | unheardSentences 列表与实际播放不符 | splitSentences() 按 `[.!?]` 分隔，已有单元测试；打断时记录当前句子索引确保精确 |
| LLM 未遵守 Unheard Content Warning | AI 仍引用用户没听到的内容 | conversation-tutor base prompt 中明确指示，温度 0.7 下大概率遵守；E2E 测试覆盖 |
| 话题库存不足（用户在同一场景练习超过 15 次） | 无新话题可推荐 | 推荐引擎包含循环逻辑：库存耗尽时重置所有话题权重重新开始，并标记重复轮次 |
| DB migration 冲突（topics 和 topic_history 表同时创建）| migration 执行失败 | 分两个 migration 文件，topics 先执行，topic_history 后续执行 |

---

## Web Frontend MVP (R-081 ~ R-092)

### Business Process Flow

```mermaid
flowchart TD
    START(("打开 Web 应用")) --> CHECK_AUTH{本地有<br/>昵称记录?}
    CHECK_AUTH -->|否| LOGIN["登录页 — 输入昵称"]
    CHECK_AUTH -->|是| HOME
    LOGIN --> SAVE_NICK["存储昵称到 AsyncStorage"]
    SAVE_NICK --> HOME

    HOME["🏠 首页 · 场景选择<br/>────────<br/>6 个场景卡片 + CEFR 选择器"]
    HOME --> SEL_SCENE["选择场景"]
    SEL_SCENE --> SEL_CEFR["选择 CEFR 级别"]
    SEL_CEFR --> CREATE_SESS["POST /test/session"]
    CREATE_SESS --> CHAT

    CHAT["🎙️ 语音对话页<br/>────────<br/>聊天气泡 + 麦克风 + 打断按钮"]
    CHAT --> WS_CONNECT["WebSocket 连接<br/>ws://host/ws?sessionId=xxx"]

    subgraph VOICE_LOOP["语音对话循环"]
        MIC_READY["麦克风就绪"] --> USER_SPEAK["用户说话<br/>48kHz→16kHz→PCM→base64"]
        USER_SPEAK --> SEND_AUDIO["发送 audio_chunk"]
        SEND_AUDIO --> RECV_TRANSCRIPT["收到 transcript<br/>interim: 实时字幕<br/>final: 消息落定"]
        RECV_TRANSCRIPT -->|interim| SEND_AUDIO
        RECV_TRANSCRIPT -->|final| AI_REPLY["AI 回复<br/>tts_stream 播放 + 文字"]
        AI_REPLY -->|用户打断| BARGIN["barge_in → 停 TTS"]
        BARGIN --> MIC_READY
        AI_REPLY -->|播放完成| MIC_READY
    end

    MIC_READY -->|结束会话| END_SESS["结束会话"]
    END_SESS --> REPORT["📊 会话报告<br/>纠错汇总 + 评分 + 建议"]

    REPORT --> PROGRESS["📈 学习进度<br/>统计卡片 + 趋势图 + CEFR 进度"]
    HOME -.->|Tab| PROGRESS
    PROGRESS -.->|Tab| SETTINGS["⚙️ 设置<br/>昵称/音频/CEFR/退出"]
    SETTINGS -->|退出| LOGIN
```

### Scope & Boundaries

**In Scope:**
- Expo (React Native Web) 项目搭建，Expo Router 文件式路由
- 6 页面：登录、首页(场景选择)、语音对话、会话报告、学习进度、设置
- WebSocket 双向音频流（audio_chunk / tts_stream / transcript / barge_in）
- HTTP API 对接（/scenarios, /test/session, /test/text, /test/tts）
- 浏览器麦克风采集 + PCM 重采样
- AudioContext 调度 TTS 播放
- 聊天 UI (用户/AI 气泡) + 打断按钮
- 响应式布局 + 浅色/深色主题

**Out of Scope:**
- 不做后端 API 改动
- 不做用户认证系统 (简易昵称登录)
- 不做 /test 和 /trace 页面替代
- 不做微信小程序
- 不做 WebRTC 切换 (WebSocket only)

### Technical Standards

| 维度 | 标准 |
|---|---|
| 语言 | TypeScript (strict mode) |
| 框架 | Expo SDK 52 + React Native |
| 路由 | Expo Router (file-based) |
| 状态管理 | React Context + useReducer |
| 音频 API | Web Audio API |
| 存储 | AsyncStorage |
| 图表 | victory-native |
| 测试 | Vitest (unit) + Playwright (e2e) |

### Design Decisions

| 决策 | 选择 | 理由 | 备选 |
|---|---|---|---|
| 路由方案 | Expo Router (file-based) | 与 React Navigation 集成，支持 web + native 统一 | React Navigation 手动配置 |
| 音频采集 | Web Audio API ScriptProcessor | 浏览器标准，控制精度高 | AudioWorklet (兼容性差) |
| 图表库 | victory-native | 跨平台兼容 Expo | recharts (仅 web) |
| 状态管理 | Context + useReducer | 轻量够用，不引入额外依赖 | Zustand, Redux |

### Component Architecture

```
mvp/client/
├── app/                          # Expo Router (file-based)
│   ├── _layout.tsx               # Root layout (theme, auth guard)
│   ├── (tabs)/
│   │   ├── _layout.tsx           # Tab navigator
│   │   ├── index.tsx             # 首页 — 场景选择
│   │   ├── progress.tsx          # 学习进度
│   │   └── settings.tsx          # 设置页
│   ├── login.tsx                 # 登录页
│   └── chat.tsx                  # 语音对话页
│
├── src/
│   ├── services/
│   │   ├── http.service.ts       # HTTP API 封装
│   │   ├── websocket.service.ts  # WebSocket 连接管理
│   │   └── audio/
│   │       ├── capture.ts        # 麦克风采集 + 重采样
│   │       └── playback.ts       # TTS PCM 解码 + 调度播放
│   │
│   ├── hooks/
│   │   ├── useAuth.ts            # 登录状态
│   │   ├── useScenarios.ts       # 场景列表
│   │   ├── useVoiceChat.ts       # 语音对话状态机
│   │   ├── useAudioCapture.ts    # 麦克风 hook
│   │   └── useTTSPlayback.ts     # TTS 播放 hook
│   │
│   ├── contexts/
│   │   ├── AuthContext.tsx        # 用户登录状态
│   │   └── ThemeContext.tsx       # 主题上下文
│   │
│   ├── components/
│   │   ├── ScenarioCard.tsx       # 场景卡片
│   │   ├── ChatBubble.tsx         # 聊天气泡
│   │   ├── ChatList.tsx           # 消息列表
│   │   ├── MicButton.tsx          # 4 状态麦克风按钮
│   │   ├── InterruptButton.tsx    # 打断按钮
│   │   ├── TranscriptDisplay.tsx  # 实时字幕
│   │   ├── ConnectionStatus.tsx   # 连接指示器
│   │   ├── CEFRSelector.tsx       # CEFR 选择器
│   │   ├── StatsCard.tsx          # 统计卡片
│   │   └── CEFRProgressBar.tsx    # CEFR 进度条
│   │
│   └── design/
│       └── tokens.ts             # 设计 Token
│
├── app.json
├── package.json
└── tsconfig.json
```

### Voice Chat State Machine

```mermaid
stateDiagram-v2
    [*] --> idle : 进入对话页

    idle --> connecting : WebSocket 连接中
    connecting --> ready : connected 消息
    connecting --> error : 连接失败
    error --> connecting : 重试
    error --> idle : 取消

    ready --> listening : 用户点击麦克风
    listening --> processing : 用户停止说话 (final transcript)
    listening --> idle : 取消录音

    processing --> playing : AI 回复开始 (tts_stream)
    processing --> ready : 无回复/错误

    playing --> listening : 用户打断 (barge_in)
    playing --> ready : AI 播放完成 (isLast=true)

    ready --> ended : 结束会话
    ended --> [*]
```

### WebSocket Protocol (Client ↔ Server)

**Client → Server:**

| 消息类型 | 字段 | 说明 |
|---|---|---|
| `audio_chunk` | data (base64 PCM), timestamp, sampleRate | 用户语音数据 |
| `barge_in` | timestamp, reason? | 打断 AI 播放 |
| `ping` | timestamp | 心跳 |

**Server → Client:**

| 消息类型 | 字段 | 说明 |
|---|---|---|
| `connected` | sessionId, timestamp | 连接成功 |
| `transcript` | text, isFinal, confidence, timestamp, role | ASR 转写 |
| `tts_stream` | data (base64 PCM), sequenceNumber, isLast, timestamp | AI 语音流 |
| `session_event` | event (phase_change/wrapup/session_end), data?, timestamp | 会话事件 |
| `error` | code, message, timestamp | 错误信息 |
| `pong` | timestamp | 心跳响应 |

### HTTP API (existing backend)

| Endpoint | Method | Request | Response |
|---|---|---|---|
| `/scenarios` | GET | — | `{ scenarios: Scenario[] }` |
| `/test/session` | POST | `{ scenarioCode, startPhase? }` | `{ session: SessionConfig }` |
| `/test/text` | POST | `{ text?, enrichedTranscript? }` | `{ response, corrections }` |
| `/test/tts` | POST | `{ text }` | `audio/mpeg` binary |

### Risks & Mitigations

| 风险 | 缓解措施 |
|---|---|
| iOS Safari AudioContext 限制 | detect + user interaction resume() |
| WebSocket 不稳定 | 自动重连 + 指数退避 |
| 麦克风权限拒绝 | 友好提示 + 引导浏览器设置 |
| Expo Web 库不兼容 | 优先 expo-* 或 web-compatible |

---

---

## Feature: Trace 页面 Session 聚合 (R-109 ~ R-113)

### Business Process Flow

```mermaid
flowchart TD
    A[用户打开 /trace 页面] --> B{URL 参数?}
    B -->|?sessionId=N&roundIndex=M| C[展开 Session N + 选中 Round M + 加载详情]
    B -->|?sessionId=N| D[展开 Session N，显示 Round 列表]
    B -->|无参数| E[侧边栏显示 Session 列表]

    C --> F[右侧展示 Round M 的 Trace 详情]
    D --> G[用户点击某个 Round]

    E --> H[用户浏览 Session 卡片列表]
    H --> I{点击 Session 卡片}
    I -->|展开| J[展开该 Session 下 Round 列表，手风琴模式]
    J --> G
    G --> F

    F --> K[Gantt + 耗时分布 + Node Cards + 输入/输出]

    L[点击"运行测试用例"] --> M[Pipeline 执行]
    M --> N[Trace 异步写入 DB]
    N --> E
```

### Scope & Boundaries

**In Scope:**
- 新增 `GET /trace/sessions` API，按 session 聚合 trace_runs，返回统计信息
- 侧边栏从平铺 run 列表改为二级结构：Session 卡片 → Round 列表
- URL query 参数 `?sessionId=N` 和 `?sessionId=N&roundIndex=M` 支持直接定位
- 手风琴模式：同时只展开一个 Session
- 详情区复用现有 `loadRunDetail` / `renderRunDetail` 逻辑

**Out of Scope (Non-Goals):**
- 不新增额外编号体系（使用现有 sessionId + roundIndex）
- 不添加跨轮次对比视图（Trend、Diff 等）
- 不修改 `trace_runs` / `trace_nodes` 数据库 schema
- 不改变单轮 Trace 详情的渲染内容（Gantt / Node Cards / IO）
- 不添加认证/授权层（延用现有无认证模式，安全扫描提示另案处理）

### Technical Standards

| 项目 | 标准 |
|---|---|
| 后端 | Hono (同 server.ts 现有路由风格)，Drizzle ORM |
| 前端 | 纯 HTML + vanilla JS（同现有 trace.html），不引入框架 |
| API 格式 | JSON，与现有 `/trace/runs` 风格一致 |
| 兼容性 | 现有 `/trace/runs`、`/trace/runs/:id` 保持不变 |
| CSS | 沿用现有 trace.html 样式规范（Tailwind 风格自定义 CSS） |

### Design Decisions

| 决策 | 选择 | 理由 | 备选 |
|---|---|---|---|
| Session API 数据来源 | SQL 聚合查询（JOIN trace_runs + sessions + scenarios） | 一次查询完成，减少前端 N+1 请求 | N+1 前端查询 |
| 手风琴模式 | 前端状态管理，不涉及后端 | 纯 UI 行为，不需要 API 支持 | URL 参数记录展开状态 |
| Round 列表嵌入 Session API | `/trace/sessions?sessionId=N` 返回该 session 的 runs 列表 | 减少请求数，展开时无需额外 fetch | 单独 `/trace/sessions/:id/runs` |
| Round 定位参数 | `roundIndex` 而非 `roundId` | 业务语义更自然，与现有 `roundIndex` 一致 | `runId` |

### Risks & Mitigations

| 风险 | 缓解措施 |
|---|---|
| Session 列表为空（无数据） | 侧边栏显示空状态提示 + CTA 引导运行测试 |
| sessionId 对应的 session 无 trace_runs | API 仍返回 session（roundCount=0），前端显示空 session |
| trace.html 单文件过大 | 本次不拆分，后续必要时再模块化 |
| 并发查询时 SQL 性能 | trace_runs 表数据量小（< 10K），单表聚合查询无性能风险 |

---

---

## Feature: Benchmark 升级 + SOE 发音评估器实装

> Based on: devflow/requirements.md (R-118 ~ R-126)

### Business Process Flow

#### Flow 1: SOE 发音评估器修复与验证

```mermaid
flowchart TD
    BUG["trace-writer.ts:69
    硬编码 status='skip'"] --> FIX["改为:
    pronunciationEvaluation.scores.overall > 0
    ? 'ok' : 'skip'"]
    FIX --> ENV["配置 .env:
    PRONUNCIATION_PROVIDER=tencent-soe
    TENCENT_SECRET_ID=...
    TENCENT_SECRET_KEY=..."]
    ENV --> VERIFY["POST /test/text + audioBase64
    → 检查 trace 中 pronunciationEvaluation
    → scores 不再全是 0
    → status 显示 'ok'"]
```

#### Flow 2: Benchmark Cases 升级与新增

```mermaid
flowchart TD
    subgraph Update["更新现有"]
        U1["text_evaluator.jsonl (53 cases)
        补齐 input_snapshot 字段:
        - abilityScore
        - kgWeaknesses  
        - enrichedTranscript
        - fluencyMetrics"]
        U2["补充 C1/C2 cases (5-8 cases)
        当前: C1=1, C2=0"]
    end

    subgraph Mock["创建 Mock Adapter"]
        M1["MockPronunciationAdapter
        - 3 档预设: high/medium/low
        - 实现 PronunciationProvider
        - 环境变量控制启用"]
    end

    subgraph NewCases["新增 Golden Cases"]
        N1["pronunciation_evaluator.jsonl
        15-20 cases:
        - 高/中/低分 × 3
        - audioBuffer=null × 2
        - phoneme errors × 3
        - 空 transcript × 2"]
        N2["scene_evaluator.jsonl
        10-15 cases:
        - 场景匹配 × 5
        - 阶段感知 × 3
        - 角色一致性 × 3
        - 边界 × 2"]
    end

    U1 --> U2
    M1 --> N1
```

#### Flow 3: 历史对话 → TurnCase

```mermaid
flowchart LR
    DB["trace_runs 表"] -->|"SQL:
    SELECT DISTINCT ON(scenario, cefr)
    userText, aiResponse, sessionId
    分层抽样 20 条"| JSON["中间 JSON 数组"]
    JSON -->|"LLM 逐条生成:
    - criteria (3+ 维度)
    - case_id: rc-{scenario}-{index}
    - 评分标准段落"| JSONL["cases/turn/
    real-conversations.jsonl"]
```

#### Flow 4: 全量重跑 Benchmark

```mermaid
flowchart TD
    RUN["tsx benchmarks/cli.ts run"] --> EVAL["评估:
    node/text_evaluator.jsonl
    node/pronunciation_evaluator.jsonl (mock)
    node/scene_evaluator.jsonl
    turn/real-conversations.jsonl"]
    EVAL --> CHECK{"pass_rate ≥ 80%?"}
    CHECK -->|Yes| REPORT["tsx benchmarks/cli.ts report
    产出 HTML 报告 ✓"]
    CHECK -->|No| FIX2["分析失败 case
    调整 criteria 或修复 node/prompt"]
    FIX2 --> RUN
```

### Spec Boundaries

**In Scope:**
- 修改 `trace-writer.ts:69` 1 行代码
- 在 `demo/benchmarks/` 下创建 `MockPronunciationAdapter`
- 修改 `demo/benchmarks/cli.ts` `cmdRun()` 支持 mock 注入
- 手写 3 个 JSONL 文件（text_evaluator 更新、pronunciation 新增、scene 新增）
- SQL 查询 + LLM 辅助生成 turn-level cases
- 跑 benchmark 并验证

**Out of Scope:**
- 不修改 pipeline 业务逻辑（graph.ts / nodes / session-pipeline）
- 不新增 npm 依赖
- 不创建 session-level golden cases
- 不修改 benchmark runner / judge / comparator / reporter
- 不生成 teaching_engine / safety_guard / response_agent 的 cases
- 不新增 benchmark CLI 命令

### Technical Design

#### Mock Adapter 注入机制

```typescript
// demo/benchmarks/cli.ts — 在 cmdRun() 中添加
const BENCH_MOCK_PRONUNCIATION = process.env.BENCH_MOCK_PRONUNCIATION === "true";

const NODE_FNS: Record<string, ...> = {
  text_evaluator: ...,
  pronunciation_evaluator: BENCH_MOCK_PRONUNCIATION
    ? createMockPronunciationEvaluator("medium")  // 默认中等分数
    : (input) => pronunciationEvaluatorNode(input as any),
  ...
};
```

Mock adapter 在 `demo/benchmarks/helpers/mock-pronunciation.ts`:

```typescript
export class MockPronunciationAdapter implements PronunciationProvider {
  name = "mock-pronunciation";
  private mode: "high" | "medium" | "low";

  constructor(mode: "high" | "medium" | "low" = "medium") { this.mode = mode; }

  async evaluate(audioBuffer: Buffer, config: PronunciationConfig): Promise<PronunciationResult> {
    const scores = {
      high:    { accuracy: 92, fluency: 90, completeness: 95, prosody: 88, overall: 91 },
      medium:  { accuracy: 72, fluency: 75, completeness: 70, prosody: 68, overall: 73 },
      low:     { accuracy: 45, fluency: 50, completeness: 42, prosody: 40, overall: 48 },
    }[this.mode];
    return { scores, phonemeErrors: [], duration: 2.5 };
  }
}
```

#### Golden Case 文件结构

```
demo/benchmarks/cases/
  node/
    text_evaluator.jsonl          ← 更新: 补齐字段 + 补 C1/C2
    pronunciation_evaluator.jsonl ← 新增: 15-20 cases
    scene_evaluator.jsonl         ← 新增: 10-15 cases
  turn/
    real-conversations.jsonl      ← 新增: 20 cases (从 trace_runs 导出)
```

#### pronunciation evaluator case 示例

```json
{
  "case_id": "pe-high-01",
  "version": "1.0.0",
  "node": "pronunciation_evaluator",
  "input_snapshot": {
    "transcriptText": "I really enjoy learning English with you.",
    "audioBuffer": "<mock-high>",
    "sessionId": "pe-session-001",
    "cefrLevel": "B1",
    "abilityScore": 650
  },
  "expected_output": {
    "scores": { "accuracy": 90, "fluency": 85, "completeness": 92, "prosody": 88, "overall": 89 },
    "phonemeErrors": []
  },
  "criteria": [
    { "dimension": "correctness", "description": "Clear speech: accuracy >= 85, overall >= 85", "min_score": 4 },
    { "dimension": "robustness", "description": "No hallucinated phoneme errors", "min_score": 4 }
  ],
  "generated_at": "2026-06-07T00:00:00Z",
  "generation_params": { "method": "manual", "mode": "high" }
}
```

#### 历史对话 SQL 抽样策略

```sql
SELECT DISTINCT ON (tr.session_id)
  tr.id, tr.session_id, tr.round_index, tr.user_text, tr.ai_response,
  tr.total_duration_ms, tr.state_snapshot, tr.created_at,
  s.cefr_level, sc.name AS scenario_name
FROM trace_runs tr
JOIN sessions s ON s.id = tr.session_id
JOIN scenarios sc ON sc.id = s.scenario_id
WHERE tr.ai_response != '' AND length(tr.user_text) > 10
ORDER BY tr.session_id, tr.round_index
LIMIT 100;  -- 再从结果中分层抽样 20 条
```

#### TurnCase 生成 LLM Prompt 概要

对每条导出对话，调用 LLM（DeepSeek）生成 criteria:

```
你是 BDD 测试用例生成器。给定一条真实对话记录，生成该 turn 的评价标准。

用户输入: {userText}
AI 回复: {aiResponse}
场景: {scenarioName}
CEFR: {cefrLevel}

输出格式:
{
  "case_id": "rc-{scenario}-{index}",
  "criteria": [
    { "dimension": "correctness", "description": "...", "min_score": 3 },
    { "dimension": "teaching_quality", "description": "...", "min_score": 3 },
    { "dimension": "...", "description": "...", "min_score": 3 }
  ]
}

要求:
- correctness: AI 回复是否语法正确、逻辑连贯
- teaching_quality: 是否符合 CEFR 级别、有教学价值
- 第三个维度根据场景特点选择（robustness / consistency）
- 每条 criteria 有具体的可评判描述
```

### Design Decisions

| 决策 | 选择 | 理由 |
|------|------|------|
| Mock 注入方式 | `BENCH_MOCK_PRONUNCIATION` 环境变量 | 不修改 factory 和 node 代码，最小侵入 |
| pronunciation cases 生成 | 手写 JSONL | 输出结构固定（scores + phonemeErrors），LLM 合成无优势 |
| scene cases 生成 | 手写 JSONL | 场景逻辑确定，手写更可控 |
| Mock adapter 位置 | `demo/benchmarks/helpers/` | 与现有 mock-llm.ts 同目录 |
| 历史对话抽样 | SQL DISTINCT ON + 后处理分层 | 保证场景/CEFR 覆盖多样性 |
| Criteria 生成 | LLM as Judge 补生成 | 历史对话没有预定义 criteria，AI 辅助最高效 |

### Risks & Mitigations

| 风险 | 缓解措施 |
|------|----------|
| SOE API 凭证未配置导致无法验证 R-119 | R-119 只验证配置链路，API 不可用时 graceful fallback |
| 更新 text_evaluator cases 后 pass_rate 低于 80% | R-126 中低于 80% 时分析失败 case，调整 criteria 或 prompt |
| Mock adapter output 与真实 SOE 差异导致 judge 评分偏差 | Mock 只用于 benchmark 评分稳定性，真实环境不启用 mock |
| 历史 trace_runs 数据不足 20 条（覆盖不够） | 降级方案：合成引擎补足缺失场景 |
| 手写 JSONL 中 NodeCase 格式与 runner 期望不一致 | 先用 mock adatper 跑单条 case 验证格式 |

---



---

# ASR 中途停顿智能合并

> Generated: 2026-06-07
> Based on: devflow/requirements.md (R-127 ~ R-130)

## Business Process Flow

```mermaid
stateDiagram-v2
    [*] --> 等待语音 : 会话开始

    等待语音 --> 收集中 : 用户开始说话\n(ASR 识别中)

    收集中 --> 收集中 : 继续说话\n(累积识别文本)
    收集中 --> 链式窗口 : 用户停顿\n(启动 2000ms 计时器)

    链式窗口 --> 链式窗口 : 停顿继续中...
    链式窗口 --> 收集中 : 用户继续说话\n(合并新旧文本，重置计时)
    链式窗口 --> 已提交处理中 : 2000ms 计时到\n(提交给 AI 处理)

    已提交处理中 --> 播放回复 : AI 处理完成\n(播放 TTS)
    已提交处理中 --> 收集中 : 用户又开始说话\n(撤回请求，合并文本)

    播放回复 --> 等待语音 : 播放完毕\n(等待下一轮)
    播放回复 --> 收集中 : 用户打断\n(barge-in)
```

### ASRBridge 内部状态机

```mermaid
stateDiagram-v2
    [*] --> IDLE

    IDLE --> COLLECTING : audio 到达

    COLLECTING --> COLLECTING : audio 到达\n(累积 chunk)
    COLLECTING --> SUBMITTED : 2000ms 无 audio\n(触发 finalizedCallback)

    SUBMITTED --> SUBMITTED : (等待 Pipeline 完成)
    SUBMITTED --> COLLECTING : audio 到达\n(通知 Pipeline 取消\n合并新旧 chunks)
    SUBMITTED --> IDLE : Pipeline 完成\n(notifyComplete)
```

## Scope & Boundaries

### In Scope
- ASRBridge: 链式窗口超时 800ms → 2000ms
- ASRBridge: 提交后保留 chunks 支持合并
- ASRBridge: 新增 `isPending` 状态属性
- ASRBridge: 新增 `notifyComplete()` 方法供 Pipeline 通知处理完成
- SessionPipeline: 追踪飞行中 GraphRunner Promise
- SessionPipeline: 检测 isPending 时取消旧请求、合并重提交
- SessionPipeline: 取消的请求跳过 TTS/错误记录/trace 等副作用

### Out of Scope (Non-Goals)
- 不修改 ASR Provider 层（Deepgram/Paraformer）的 endpointing 参数
- 不引入 LLM 做语义完整性判断
- 不做用户说话习惯的自适应学习
- 不修改 WebSocket 协议层
- 不修改 LangGraph 节点逻辑

## Technical Standards

- 代码风格遵循现有 `asr-bridge.ts` 和 `session-pipeline.ts` 的模式
- ASRBridge 状态通过私有字段 `_pending: boolean` 管理，通过 `get isPending()` 暴露
- SessionPipeline 使用 AbortController 或等效的 `cancelled` 标志实现软取消
- 所有日志沿用 `[asr-bridge]` / `[session-pipeline]` 前缀约定
- 不引入新的 npm 依赖

## Design Decisions

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| 2000ms Chain Window | 1s 太短（思考停顿仍可能截断），3s 太长（响应延迟明显），2s 是折中 | 1.5s / 3s / 自适应 |
| 软取消（ignoreResult flag）而非 AbortController | LangGraph 内部调用 LLM API，无法真正中断 HTTP 请求；软取消实现简单，资源浪费可控（旧请求的 LLM 调用仍会完成但结果丢弃） | AbortController 硬中断 / 取消 HTTP 请求 |
| ASRBridge 保留 chunks 不清空 | 这是实现合并的核心前提；清空后无法恢复前半句 | 在 SessionPipeline 层缓存、提交时传回旧文本 |
| ASRBridge.notifyComplete() 而非自动检测 Promise | Promise 生命周期在 SessionPipeline，ASRBridge 无法自动感知；显式通知解耦清晰 | ASRBridge 接受 Promise 参数自行追踪 |
| isPending 仅在 SUBMITTED 期间为 true | 简化状态管理，COLLECTING 期间为 false（尚未提交） | 所有非 IDLE 状态都为 true |

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| 2000ms 让流畅用户感到响应变慢 | Medium — 用户说完到 AI 响应增加 1.2s | 混合方案：已提交后可撤回，不需等满 2s；正常用户说完停顿通常 > 2s |
| 取消的 LLM 请求浪费 API 调用费用 | Low — 仅在用户中途停顿又继续时触发 | 频率预估低（每 10-20 轮才发生 1 次），成本影响可忽略 |
| 连续多次撤回导致 chunks 无限增长 | Low | 单次对话通常 ≤ 3 次撤回；chunks 最大为一次完整对话的文本量（< 500 words） |
| notifyComplete() 未调用导致 isPending 永久 true | High — 后续所有音频都会被当作"合并"而非新提交 | SessionPipeline 中 `onFinalizedText` 回调始终调用 `notifyComplete()`（含 catch 路径） |
| session.stop() 时存在 pending run | Medium — 资源泄漏 | stop() 中检查 isPending，若有则调用 notifyComplete() 清理 |

---

# MVP 产品化: Server 多用户 + Web 客户端 (R-131 ~ R-142)

> Generated: 2026-06-07
> Based on: devflow/requirements.md (R-131 ~ R-142)

## Business Process Flow

### Flow 1: 用户首次使用（匿名登录 → 场景选择 → 对话）

```mermaid
flowchart TD
    subgraph 首次访问["首次访问"]
        OPEN[用户打开 Web 页面]
        OPEN --> CHECK{本地有 userId?}
        CHECK -->|否| NICKNAME[输入昵称]
        NICKNAME --> REGISTER[POST /users/anonymous]
        REGISTER --> SAVE[存储 userId + nickname 到 localStorage]
        SAVE --> SCENE
        CHECK -->|是| SCENE[场景选择页]
    end

    subgraph 场景选择["场景选择"]
        SCENE --> LOAD[GET /scenarios 加载场景列表]
        LOAD --> FILTER{选择 CEFR 筛选?}
        FILTER -->|是| SHOW[显示匹配场景卡片]
        FILTER -->|否| SHOWALL[显示全部场景卡片]
        SHOW --> CLICK[用户点击场景卡片]
        SHOWALL --> CLICK
    end

    subgraph 创建会话["创建会话"]
        CLICK --> CREATE[POST /sessions 创建会话]
        CREATE --> POOL[SessionPool 创建 GraphRunner]
        POOL --> REDIRECT[跳转语音对话页]
    end

    subgraph 语音对话["语音对话"]
        REDIRECT --> WS_CONNECT[WebSocket 连接 /ws?sessionId=N]
        WS_CONNECT --> READY[连接就绪，AI 播放开场白]
        READY --> LISTEN[麦克风就绪，等待用户说话]
        LISTEN --> SPEAK[用户说话]
        SPEAK --> ASR[ASR 实时识别]
        ASR --> FINAL[静默 >=2s → 文本确定]
        FINAL --> LLM[LLM 处理中...]
        LLM --> TTS[AI 语音回复]
        TTS --> LISTEN
    end

    subgraph 打断["打断流程"]
        TTS -->|播放中| BG_USER[用户开口说话]
        BG_USER --> INTERRUPT[TTS 中断]
        INTERRUPT --> LISTEN
        TTS -->|播放中| BG_BTN[点击打断按钮]
        BG_BTN --> INTERRUPT
    end

    subgraph 结束会话["结束会话"]
        LISTEN --> END_BTN[用户点击结束]
        END_BTN --> WRAPUP[session wrapup]
        WRAPUP --> REPORT[会话报告页]
        REPORT --> AGAIN{再来一轮?}
        AGAIN -->|是| SCENE
        AGAIN -->|否| SCENE
    end
```

### Flow 2: SessionPool 架构（Server 内部）

```mermaid
flowchart TD
    subgraph HTTP["HTTP 路径"]
        CREATE_SESS[POST /sessions]
        SEND_TEXT[POST /sessions/:id/text]
    end

    subgraph WS["WebSocket 路径"]
        WS_CONN[ws://host/ws?sessionId=N]
        WS_MSG[audio_chunk / barge_in]
    end

    subgraph Pool["SessionPool 单例"]
        MAP[Map<sessionId, SessionHandle>]
    end

    subgraph Handle["SessionHandle"]
        RUNNER[GraphRunner]
        PIPELINE[SessionPipeline / null]
        META[session metadata]
    end

    CREATE_SESS --> MAP
    SEND_TEXT --> MAP
    WS_CONN --> MAP
    WS_MSG --> MAP

    MAP --> Handle
```

### Flow 3: WebSocket 连接与 Session 绑定

```mermaid
sequenceDiagram
    actor User
    participant Web as Web Client
    participant HTTP as Hono Server
    participant Pool as SessionPool
    participant WSM as wsManager
    participant Pipeline as SessionPipeline

    User->>Web: 点击场景卡片
    Web->>HTTP: POST /sessions { scenarioCode, userId }
    HTTP->>Pool: create(sessionId, meta)
    Pool-->>HTTP: SessionHandle (graphRunner only)
    HTTP-->>Web: { sessionId, scenario, openingLine }

    Web->>WSM: WebSocket /ws?sessionId=N
    WSM->>Pool: get(sessionId)
    Pool-->>WSM: SessionHandle
    WSM->>Pipeline: new SessionPipeline(config, wsManager)
    WSM->>Pool: attachPipeline(sessionId, pipeline)
    Pipeline->>Pipeline: start() — init ASR + wire finalized → graphRunner
    WSM-->>Web: { type: "connected", sessionId }

    loop 对话循环
        Web->>WSM: audio_chunk
        WSM->>Pipeline: onAudio(data)
        Pipeline->>Pipeline: ASR → finalized → graphRunner.run() → TTS
        Pipeline->>WSM: sendToSession(tts_stream)
        WSM-->>Web: tts_stream
    end

    Web->>WSM: close
    WSM->>Pipeline: destroy()
    WSM->>Pool: detachPipeline(sessionId)
```

## Scope & Boundaries

### In Scope

**Server 端:**
- SessionPool 类：管理 `Map<string, SessionHandle>`，替代全局 `testRunner`
- SessionHandle：封装 GraphRunner + SessionPipeline（可选）+ session metadata
- 新增 `POST /users/anonymous` API（匿名用户创建）
- 新增 `POST /sessions` API（创建 session，替代 `/test/session`）
- 新增 `POST /sessions/:id/text` API（文本输入，替代 `/test/text`）
- ws-manager 与 SessionPool 集成：WebSocket 连接时从 Pool 获取/创建 SessionHandle
- 现有 `/test/*` 端点保留但标记 deprecated

**Web 客户端:**
- `mvp/web/` React + TypeScript + Vite 项目
- 3 个核心页面：场景选择、语音对话、会话报告
- WebSocket 音频采集/播放完整链路
- 匿名用户注册与 localStorage 持久化

### Out of Scope (Non-Goals)

- 不做用户密码/邮箱注册系统
- 不做 Expo 移动客户端
- 不做 Docker/CI/CD 部署
- 不做 /test 和 /trace 页面替代或迁移
- 不修改 LangGraph pipeline 和 evaluator 架构
- 不修改 WebSocket 消息协议（audio_chunk / barge_in / tts_stream 等）
- 不实现学习进度页（R-090）/ 设置页（R-091）——仅占位

## Technical Standards

| 维度 | 标准 |
|------|------|
| 后端语言 | TypeScript (strict mode) |
| 后端框架 | Hono (HTTP) + ws (WebSocket) |
| 数据库 | PostgreSQL + Drizzle ORM |
| 前端框架 | React 18 + TypeScript |
| 构建工具 | Vite 5 |
| 路由 | React Router v6 (client-side) |
| 样式 | CSS Modules + 设计 Token 复用 demo/ |
| 音频 API | Web Audio API (MediaRecorder + AudioContext) |
| 代码规范 | 无注释（非显而易见除外），函数优先，接口优先于 type alias |

## Design Decisions

| 决策 | 选择 | 理由 | 备选 |
|------|------|------|------|
| SessionPool 作为独立单例 | `export const sessionPool = new SessionPool()` | 与 wsManager 模式一致，server.ts 和 ws-manager 可共享引用 | 合并到 wsManager |
| HTTP /test/text 路径保留 | 保留原有端点 + 新增 /sessions/:id/text | 向后兼容，trace-demo 和手动测试不受影响 | 直接替换 |
| 匿名 userId 格式 | `anon_<nanoid(12)>` | 足够随机（62^12 ≈ 3e21 空间），不可猜测 | UUID / autoincrement |
| SessionHandle.pipeline 可选 | `SessionPipeline \| null` | HTTP 文本输入不需要 pipeline（无 WS 连接） | 拆分两个 Handle 类型 |
| Web 客户端路由 | 3 个独立页面 + React Router | 简单直接，不需要 SPA hydration | Next.js / Expo Router |
| 音频采集方案 | MediaRecorder → AudioContext 重采样 | 浏览器原生 API，demo/ 已验证可行 | AudioWorklet (兼容性差) |
| 样式方案 | CSS Modules + CSS 自定义属性 | 无额外依赖，复用 demo/ 设计 token | Tailwind / styled-components |

## Architecture: SessionPool

```typescript
// mvp/server/src/session/session-pool.ts

interface SessionHandle {
  sessionId: number;
  graphRunner: GraphRunner;
  pipeline: SessionPipeline | null;  // null until WebSocket connects
  meta: {
    userId: number;
    scenarioId: string;
    scenarioName: string;
    cefrLevel: string;
    createdAt: number;
  };
}

class SessionPool {
  private sessions = new Map<number, SessionHandle>();

  create(sessionId: number, meta: SessionMeta): SessionHandle;
  get(sessionId: number): SessionHandle | undefined;
  attachPipeline(sessionId: number, pipeline: SessionPipeline): void;
  detachPipeline(sessionId: number): void;
  delete(sessionId: number): void;
  getByUserId(userId: number): SessionHandle[];
}

export const sessionPool = new SessionPool();
```

## API Design

### 新增 API

| Endpoint | Method | Request | Response | 说明 |
|----------|--------|---------|----------|------|
| `/users/anonymous` | POST | `{ nickname: string }` | `{ userId: string, nickname: string }` | 创建匿名用户 |
| `/sessions` | POST | `{ scenarioCode: string, userId: string, cefrLevel?: string }` | `{ sessionId, scenario, openingLine, ... }` | 创建会话（替代 /test/session） |
| `/sessions/:id/text` | POST | `{ text: string, audioBase64?: string }` | `{ response, corrections, round, ... }` | 文本输入（替代 /test/text） |

### 保留 API（向后兼容）

| Endpoint | 说明 |
|----------|------|
| `POST /test/session` | deprecated，内部 redirect 到 /sessions |
| `POST /test/text` | deprecated，内部 redirect 到 /sessions/:id/text |
| `POST /test/reset` | 改为从 SessionPool 获取/创建 runner |
| `POST /test/trace-demo` | 改为使用 SessionPool |
| `GET /test` | test.html — 开发工具保留 |
| `GET /trace` | trace.html — 开发工具保留 |

### API 鉴权

- 所有 `/sessions/*` 请求携带 `userId` 参数（header 或 body）
- 服务端验证 session 归属（session.userId === request.userId），不匹配返回 403
- `/users/anonymous` 无需鉴权

## Web Client Architecture

```
mvp/web/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── src/
│   ├── main.tsx              # ReactDOM.createRoot + RouterProvider
│   ├── App.tsx               # Route definitions
│   ├── services/
│   │   ├── api.ts            # HTTP client (fetch wrapper + error handling)
│   │   └── websocket.ts      # WebSocket client (connect/send/close/reconnect)
│   ├── hooks/
│   │   ├── useAuth.ts        # userId/nickname from localStorage
│   │   ├── useVoiceChat.ts   # audio capture → WS → playback state machine
│   │   └── useScenarios.ts   # scenario list fetch + CEFR filter
│   ├── pages/
│   │   ├── LoginPage.tsx     # nickname input → POST /users/anonymous
│   │   ├── ScenariosPage.tsx # scenario cards + CEFR filter → POST /sessions
│   │   ├── ChatPage.tsx      # voice chat main page
│   │   └── ReportPage.tsx    # session report
│   ├── components/
│   │   ├── ScenarioCard.tsx  # scene card with name/desc/CEFR/tags
│   │   ├── ChatBubble.tsx    # user/AI message bubble
│   │   ├── ChatList.tsx      # auto-scroll message list
│   │   ├── MicButton.tsx     # 4-state microphone button
│   │   ├── ConnectionStatus.tsx # WS connection indicator
│   │   └── CEFRFilter.tsx    # CEFR level button group
│   └── styles/
│       ├── tokens.ts         # design tokens (colors/typography/spacing) from demo/
│       └── globals.css       # global styles + CSS variables
```

### Voice Chat State Machine

```mermaid
stateDiagram-v2
    [*] --> idle : 进入对话页

    idle --> connecting : WebSocket 连接中
    connecting --> ready : connected 消息
    connecting --> error : 连接失败
    error --> connecting : 重试

    ready --> listening : 用户点击麦克风
    listening --> processing : finalized transcript
    listening --> idle : 取消

    processing --> playing : AI 回复开始
    processing --> ready : 无回复/错误

    playing --> listening : 打断 (barge_in)
    playing --> ready : AI 播放完成

    ready --> ended : 结束会话
    ended --> [*]
```

## DB Schema Changes

### users 表新增字段

```sql
ALTER TABLE users ADD COLUMN anonymous_id VARCHAR(24) UNIQUE;
CREATE UNIQUE INDEX idx_users_anonymous_id ON users(anonymous_id);
```

### conversation_turns 表（新增）

```sql
CREATE TABLE conversation_turns (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  round_index INTEGER NOT NULL,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  text TEXT NOT NULL,
  corrections JSONB DEFAULT '[]',
  pronunciation JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_conversation_turns_session ON conversation_turns(session_id);
```

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| SessionPool 内存泄漏（session 不清理） | High — 长时间运行内存耗尽 | 加入 TTL 过期机制（30min 无活动自动清理）；session end 时主动 cleanup |
| HTTP 和 WS 路径竞争同一 GraphRunner | Medium — 并发调用 run() 导致状态错乱 | GraphRunner.run() 内部加锁（当前已有 currentRunId 机制防止并发） |
| 匿名用户无法跨设备恢复 | Low — 用户换设备后丢失历史数据 | 符合 MVP 定位；后续可升级为账号系统 |
| WebSocket 重连时 Pipeline 状态不一致 | Medium — 重连后 ASR/播放状态错位 | detachPipeline 时保留 graphRunner（含 conversationHistory），重连创建新 Pipeline 绑定 |
| 浏览器兼容性 | Medium — Safari AudioContext 限制 | 启动时检测 API 可用性；Safari 需用户交互后才能 resume AudioContext |

---

*Tracked by DevFlow. Do not edit manually.*

---

## Feature: test.html 用户消息增强 (R-152 ~ R-157)

> Based on: devflow/requirements.md (R-152 ~ R-157)

### Business Process Flow

```mermaid
flowchart TD
    RECORD[用户录音完成<br/>VAD 自动结束或手动停止] --> BLOB[音频数据生成 Blob URL<br/>存入消息对象中]
    BLOB --> RENDER[渲染用户消息]

    subgraph 消息结构["用户消息气泡结构"]
        WAVEFORM[波形条: 7根竖线动画<br/>点击回放录音 blob URL]
        ORIGINAL[原文: ASR 转写只读展示]
        CORRECT_BTN[修正按钮: 展开编辑行]
        TRANSLATE_BTN[翻译按钮: 查看中文翻译]
        TTS_BTN[TTS 按钮: 播放正确发音]
    end

    RENDER --> WAVEFORM
    RENDER --> ORIGINAL
    RENDER --> CORRECT_BTN
    RENDER --> TRANSLATE_BTN
    RENDER --> TTS_BTN

    WAVEFORM -->|点击| PLAY_BLOB[AudioContext 播放 blob URL]
    TRANSLATE_BTN -->|点击| FETCH_TRANS[POST /test/translate]
    FETCH_TRANS --> SHOW_TRANS[展示中文翻译 + 关键词标签]

    CORRECT_BTN -->|点击| EDIT_ROW[展开编辑行<br/>预填原文内容]
    EDIT_ROW --> USER_EDIT[用户修改文本]
    USER_EDIT --> CONFIRM{修正 ≠ 原文?}

    CONFIRM -->|是| SHOW_CORRECTED[展示独立修正文本行]
    CONFIRM -->|否| HIDE_ROW[收起编辑行<br/>不展示修正文本]

    TTS_BTN -->|点击| CHECK_CORRECTED{有修正文本?}
    CHECK_CORRECTED -->|是| TTS_CORRECTED[POST /test/tts 播放修正文本]
    CHECK_CORRECTED -->|否| TTS_ORIGINAL[POST /test/tts 播放原文]
```

### Scope & Boundaries

#### In Scope

- **test.html only** — 不改 chat.html 或其他文件
- 用户音频 blob URL 留存（内存级别，不持久化）
- 用户消息增加波形动画条（复用现有 `.msg-wavebar` CSS）
- 用户消息结构化渲染：从 `div.textContent = text` 升级为 `buildUserMessage()`
- 用户消息支持翻译按钮（复用现有 `/test/translate` API）
- 独立修正文本编辑行（非原文原地编辑）
- TTS 播放按钮：优先播放修正文本，无修正则播原文
- 纯文本输入（无音频）时：无波形条，其他功能正常

#### Out of Scope (Non-Goals)

- **不改 chat.html** — 仅限 test.html
- **不上传音频到服务端** — blob URL 仅浏览器本地内存
- **不做发音评分可视化**
- **不做修正文本的持久化** — 页面刷新后修正内容丢失
- **不修改服务端 API** — 复用现有 `/test/tts`、`/test/translate`
- **不修改 ASR pipeline** — 只改前端展示层

### Technical Standards

| 维度 | 标准 |
|------|------|
| 语言 | 纯 HTML + vanilla JavaScript（与现有 test.html 一致） |
| 框架 | 无 |
| 音频播放 | blob URL 回放用 `<audio>` 元素；TTS 复用现有 `playTTS()` |
| 音频存储 | `URL.createObjectURL(blob)` — 浏览器内存级别 |
| CSS | 复用现有 `.msg-wavebar`、`.msg-toolbar`、`.msg-translation` 样式 |
| 编码规范 | 无注释，与现有 `addMessage()` / `buildAIMessage()` 风格一致 |

### Data Model: msgStates 扩展

当前 `msgStates` 仅存储 AI 消息。扩展为用户消息也存储状态：

```javascript
// 新 (AI 消息字段不变，用户消息追加新字段)
msgStates.set(msgId, {
  text,                    // ASR 转写原文 (始终存在)
  blobUrl: null,           // 音频 blob URL (纯文本输入时为 null)
  showTranslation: false,
  translationData: null,
  correctedText: null,     // 用户修正后的文本 (未编辑时为 null)
  showCorrectionEdit: false, // 编辑行是否展开
  showCorrected: false,    // 修正文本是否展示为独立行
});
```

### Component Architecture: buildUserMessage()

对标 AI 消息的 `buildAIMessage()`，新建 `buildUserMessage()`：

```
buildUserMessage(container, msgId, text, blobUrl)
  ├── Row 1: 波形条 (.msg-wavebar, 仅 blobUrl 存在时渲染)
  │     └── 7 根 .wf-bar，点击 → <audio> 播放 blobUrl
  ├── Row 2: 原文 (.msg-original, 始终可见)
  ├── Row 3: 修正文本编辑行 (.msg-correction-edit, 默认隐藏)
  │     └── textarea 预填原文，确认后若 ≠ 原文则显示修正文本行
  ├── Row 4: 修正后文本行 (.msg-corrected-text, 默认隐藏)
  ├── Row 5: 翻译 (.msg-translation, 默认隐藏)
  └── Bottom: 工具栏 (.msg-toolbar)
        ├── 🔊 回放 (仅 blobUrl 存在时显示，播放录音)
        ├── 🔊 TTS (始终显示)
        ├── ✏️ 修正 (展开/收起编辑行)
        └── 🌐 翻译
```

### Key Implementation Changes

#### 1. `send()` 函数修改

```
当前: audioChunks → encodeWAV() → base64 → 发送 → audioChunks = []
新:   audioChunks → encodeWAV() → base64 → 发送
                    → 额外：WAV blob → URL.createObjectURL() → blobUrl
                    → audioChunks = []
                    → addMessage('user', text, ..., blobUrl)
```

#### 2. `addMessage()` 函数修改

```javascript
// 新签名
function addMessage(role, text, meta, corrections, trace, fromASR, enrichedTranscript, blobUrl)

// role === 'user' 时
if (role === 'user') {
  buildUserMessage(div, msgId, text, blobUrl);
} else if (role === 'ai') {
  buildAIMessage(div, text, meta, corrections, trace, enrichedTranscript);
}
```

#### 3. WAV Blob 生成

在 `send()` 中，除了现有 `encodeWAV()` 生成 base64，额外调用 `encodeWAVBlob()` 生成 blob URL：

```javascript
function encodeWAVBlob(chunks, sampleRate) {
  // 内部逻辑同 encodeWAV 前半部分（合并 + PCM 转换 + WAV header）
  // 返回 new Blob([wav], { type: 'audio/wav' })
}
```

### Design Decisions

| 决策 | 选择 | 理由 | 备选 |
|------|------|------|------|
| 波形条复用 `.msg-wavebar` CSS | 复用 AI 样式 | 视觉一致，用户/AI 消息镜像设计 | 新建独立样式 |
| 修正文本独立行而非原地编辑 | 原文+修正 各行独立 | 原文作为 ASR 参照始终可见 | contenteditable 原地编辑 |
| 修正文本 = 原文时隐藏修正行 | 不展示无差异修正 | 用户要求；减少视觉噪音 | 始终显示 |
| blob URL 内存存储 | `URL.createObjectURL()` | 简单，页面刷新自动清理 | IndexedDB |
| blob URL 播放用 `<audio>` | 轻量 HTML 元素 | 比 AudioContext 更简单，blob URL 天然支持 | AudioContext.decodeAudioData |
| TTS 播放复用 `playTTS()` | 同一函数 | 与现有重播逻辑一致 | 新建独立函数 |
| 翻译复用 `/test/translate` | 同一函数+API | 与 AI 消息翻译完全一致 | 新建独立函数 |

### Risks & Mitigations

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| blob URL 内存泄漏（多次录音） | Medium | 新 blob 生成前 `URL.revokeObjectURL(旧 blobUrl)` |
| 大音频 blob 卡顿 | Low — 录音 < 30s | 同现有 encodeWAV 的分块处理 |
| msgStates 字段扩展破坏 AI 消息 | Medium | 仅新增字段，AI 消息路径不读取用户专用字段 |
| `<audio>` 播放 blob URL 兼容性 | Low | 标准 HTML5 API，主流浏览器全支持 |

### CSS Additions

```css
/* ─── User Message: Correction Edit Row ─── */
.msg-correction-edit {
  display: none;
  margin-top: 6px;
}
.msg-correction-edit.open { display: block; }
.msg-correction-edit textarea {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid rgba(255,255,255,0.3);
  border-radius: 4px;
  font-size: 13px;
  font-family: inherit;
  resize: vertical;
  min-height: 36px;
  background: rgba(255,255,255,0.15);
  color: #fff;
}
.msg-correction-edit .correction-actions {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}
.msg-correction-edit .correction-actions button {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
  background: rgba(255,255,255,0.2);
  border: 1px solid rgba(255,255,255,0.3);
  color: #fff;
}

/* ─── User Message: Corrected Text Display ─── */
.msg-corrected-text {
  display: none;
  margin-top: 6px;
  padding: 4px 8px;
  background: #ecfdf5;
  border-left: 2px solid #22c55e;
  border-radius: 0 4px 4px 0;
  font-size: 13px;
  color: #047857;
}

/* ─── User Message Toolbar ─── */
.msg.user .msg-toolbar {
  border-top-color: rgba(255,255,255,0.2);
}
.msg.user .msg-toolbar button {
  color: rgba(255,255,255,0.7);
  border-color: rgba(255,255,255,0.2);
}
.msg.user .msg-toolbar button:hover {
  background: rgba(255,255,255,0.15);
  color: #fff;
}

/* ─── User Message Translation ─── */
.msg.user .msg-translation {
  background: rgba(255,255,255,0.1);
  border-color: rgba(255,255,255,0.15);
}
.msg.user .msg-translation .trans-text {
  color: rgba(255,255,255,0.85);
}
.msg.user .msg-translation .kw-tag {
  background: rgba(255,255,255,0.15);
  border-color: rgba(255,255,255,0.2);
  color: rgba(255,255,255,0.8);
}

/* ─── User Message Original Text ─── */
.msg.user .msg-original {
  display: block;
  color: rgba(255,255,255,0.9);
  background: rgba(255,255,255,0.1);
  border-color: rgba(255,255,255,0.15);
}
```

