# 英语语音陪练 MVP — 技术架构设计

> 版本: v3.0 | 日期: 2026-06-06 | 状态: 架构确认

---

## 1. 产品定义

### 1.1 产品定位

AI 驱动的全双工英语语音陪练，**练中带教**——在对话中实时引导纠错，无独立预习环节。

### 1.2 核心功能

| ID | 核心功能 | 说明 |
|---|---|---|
| CF-001 | 场景化对话教学 | 2-3 个生活场景 + 2-3 个雅思/托福高频口语场景，完整教学流程 |
| CF-002 | 口语流畅度评估 | 对用户口语流利程度评分 + 给出具体提升建议 |
| CF-003 | 智能打断纠错 | 模拟真人外教，在用户完成完整段落或卡顿时自然插入纠错 |
| CF-004 | 主动引导教学 | AI 主动发起话题、引导对话，不被动等待用户提问 |
| CF-005 | 全双工语音交互 | 用户和 AI 可同时听/说，类似真人面对面聊天 |

### 1.3 目标用户

- 留学备考群体（雅思/托福口语场景）
- 成人日常英语（旅游/社交场景）

### 1.4 产品路径

```
Web MVP → 验证产品市场匹配 → APP (React Native) → 按需微信小程序
```

### 1.5 双版本策略

| 版本 | 目的 | 模型策略 |
|---|---|---|
| **Demo 版** | 展示、推广 | 效果优先，成本不敏感 |
| **Prod 版** | 上线运营（后期） | 中国大陆合规模型 + 成本可控 + 核心体验不妥协 |

---

## 2. 技术栈选型

| 层 | 选型 | 说明 |
|---|---|---|
| 前端 | **React Native (Expo)** | Web + iOS + Android 一套代码 |
| 后端 | **Hono** (Node.js runtime) | 轻量路由，原生 WebSocket 支持 |
| Agent 编排 | **LangGraph** (TypeScript) | 状态图编排，checkpointing，流式支持 |
| 语音通道 | **WebSocket** (MVP) / **WebRTC** (Prod) | MVP: WebSocket 分片传输；Prod: WebRTC (LiveKit) 真双工 |
| 数据库 | **PostgreSQL + Drizzle ORM** | 会话记录、评分、用户档案 |
| 缓存 | **Redis** | 教学议程、会话元信息高频读写 |

### 2.1 为什么 Hono 而不是 NestJS

- 后端核心是 LangGraph 图执行 + API 路由，不是复杂业务系统
- 实时语音需要 WebSocket，Hono 原生支持
- MVP 阶段轻量快，规模化后用独立库补能力（队列、日志、迁移）
- 存在清晰的 APP 迁移路径：后端 API 与 Hono 解耦，未来可拆分

### 2.2 通信层选型：WebSocket vs WebRTC

**MVP 选择 WebSocket，Prod 演进为 WebRTC。**

| 能力 | WebSocket (MVP) | WebRTC (Prod) |
|---|---|---|
| 用户打断 AI | ✅ 客户端 VAD + `barge_in` 信令 | ✅ 原生支持 |
| 回声消除 (AEC) | ⚠️ 客户端 Web Audio API（建议戴耳机） | ✅ 浏览器原生 |
| 全双工同时说 | ⚠️ 可以但回声问题 | ✅ 原生支持 |
| 音频延迟 | ~100-300ms | ~50ms |
| 工程复杂度 | 低（标准协议） | 高（需 LiveKit/自建 SFU） |

**选择理由：**
- MVP 阶段验证教学逻辑比验证通信协议更重要
- 豆包对外 API 也是 WebSocket（已验证可行）
- 用户戴耳机即可规避大部分回声问题
- 演进路径清晰：WebSocket → WebRTC，Agent 逻辑不变

```
客户端 ←→ WebSocket ←→ 服务端
  │                        │
  ├─ 音频上行 (分片传输)    ├─ ASR 流式转录
  ├─ 音频下行 (分片接收)    ├─ Agent 处理链
  ├─ barge_in 信令          ├─ TTS 流式回传
  └─ 客户端 VAD             └─ 中断控制
```

---

## 3. Agent 编排架构

### 3.1 拓扑总览

```
                         ┌──────────────────────┐
                         │   教学策略师           │ ← 异步旁路
                         │   (每 5-8 轮运行)      │
                         └──────────┬───────────┘
                                    │ 更新议程
                         ┌──────────▼───────────┐
                         │   Redis Agenda        │
                         └──────────┬───────────┘
                                    │ 注入上下文

    ┌─────────┐    ┌───────────┐    ┌──────────────┐
    │  语音   │───▶│ WebSocket │───▶│  流式 ASR     │
    │  输入   │    │ 分片传输   │    │ (边说边出文本) │
    └─────────┘    └───────────┘    └──────┬───────┘
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    │                                             │
              ┌─────▼─────────────────┐            ┌──────────────▼──────────────┐
              │ 超前判断线（实时分析）  │            │ 主线（正常推进）              │
              │                       │            │                              │
              │ 每 1-2 句 或 4 秒      │            │ 等待大段停顿 (≥800ms)         │
              │ → 文本评估器            │            │ → 文本锁定 (Finalized)        │
              │ → 判断是否打断          │            │ → 文本评估器 ∥ 发音评估器      │
              │   ├─ 大问题 → 打断      │            │ → 教学引擎 (策略决策)          │
              │   ├─ 不需要 → 继续     │            │ → Prompt 组装                 │
              │   └─ 超时 → 放弃       │            │ → 对话导师 (LLM 生成)          │
              └───────────────────────┘            │ → 安全守卫 → TTS → 播放       │
                                                   └──────────────────────────────┘

主线组件:
  评估器 (并行) → 教学引擎 → Prompt 组装 → 对话导师 → 安全守卫 → TTS

Agent 总数: 6 个 (文本评估器 + 发音评估器 + 教学引擎 + 对话导师 + 安全守卫 + 教学策略师旁路)
```

### 3.2 Agent 职责定义

#### 超前判断线（Proactive Analysis Line）—— 实时打断检测

v3.0 新增。与主线完全独立的并行管道，在用户说话过程中实时分析，发现大问题即可打断。

| 维度 | 说明 |
|---|---|
| **职责** | 在用户说话过程中实时分析已说内容，发现大问题则打断 |
| **触发频率** | 每积累 1-2 个完整句子（句末标点）或每 4 秒，取先到者 |
| **分析组件** | 文本评估器（独立实例） |
| **超时** | 分析超过 4 秒未返回 → 放弃本次结果，不追溯 |
| **打断条件** | 大问题（严重语法错误 / 中文求助 / 明显卡顿循环） |

**核心约束：超前判断不能影响主线推进。**

三条保障规则：

| 规则 | 说明 |
|---|---|
| **完全并行** | 超前判断线和主线共享 ASR 流，但各自独立运行，互不等待 |
| **可选打断** | 超前判断线只能"建议"打断，不能"阻止"主线推进 |
| **超时放弃** | 分析超过 4 秒未返回 → 放弃，不影响主线 |

**冲突场景处理：**

| 场景 | 处理 |
|---|---|
| 超前分析还在跑，用户突然停了（大段停顿） | 主线正常走完整评估 → 回复；超前分析结果丢弃 |
| 超前分析建议打断，但用户正在流利说话 | 等用户下一个自然断点（句末/停顿 >150ms）再打断 |
| 超前分析超时（> 4 秒） | 放弃，不影响主线 |
| 超前分析发现大问题，主线也发现同样问题 | 超前打断优先（更早发现），主线不再重复纠正 |

#### 文本评估器（Text Evaluator）—— 语法与用词分析

检测用户文本中的语法错误、用词不当、表达不地道等问题。

| 维度 | 说明 |
|---|---|
| **职责** | 检测语法和用词错误，提供结构化反馈 |
| **运行方式** | 主线和超前判断线共用，按需触发 |
| **模型** | Demo: GPT-5.5 Instant / Prod: DeepSeek-V4-Flash |
| **延迟** | 300-500ms |
| **输出** | 最多 5 个语法错误 + 中文解释 + 纠正建议 |

**触发时机：**
- **主线**：大段停顿（≥800ms）后，与发音评估器并行运行
- **超前判断线**：每 1-2 句或 4 秒触发一次，分析当前已说内容

#### 发音评估器（Pronunciation Evaluator）—— 发音准确度分析

基于音频评估发音准确度、流利度、韵律。

| 维度 | 说明 |
|---|---|
| **职责** | 评估发音准确度/流利度/韵律 |
| **运行方式** | 仅主线使用，大段停顿后与文本评估器并行 |
| **服务** | Demo: Azure Speech API / Prod: 阿里云语音评测 或 驰声 |
| **延迟** | 200-500ms |
| **输出** | 结构化评分 + 音素级错误列表 |

#### 教学引擎（Teaching Engine）—— 策略决策核心

v3.0 新增。在评估器和对话导师之间插入一个独立的 LLM 决策层，负责选择本轮教学策略。

| 维度 | 说明 |
|---|---|
| **职责** | 基于评估结果和 Agenda，选择教学策略并生成结构化指令 |
| **运行方式** | 主线中，评估器完成后运行 |
| **模型** | Demo: Claude Sonnet 4.6 / Prod: DeepSeek-V4-Pro |
| **延迟** | ~150ms |
| **输出** | 策略 JSON |

**四种教学策略（MVP）：**

| 策略 | 触发条件 | 示例 |
|---|---|---|
| **回答问题** | 用户提问或求助 | 用户问 "How do you say X?" |
| **主动纠错** | 评估器发现错误 + 适合当前阶段 | 用户说 "I goed to school" → 纠正为 "went" |
| **表达升级** | 表达正确但不够地道 | "I like it" → "I'm really into it" |
| **追问引导** | 用户表达简短/Agenda 需要深化 | "What made that trip special?" |

> 长期可扩展：角色扮演、词汇复习、句型练习、场景切换等——策略字段设计为字符串枚举，新增策略只需加选项。

**策略 JSON 输出格式：**

```json
{
  "strategy": "expression_upgrade",
  "reasoning": "用户表达正确但不够地道，Agenda 要求练习 travel 词汇",
  "teachingInstructions": [
    "肯定用户的原意",
    "给出更地道版本: 'I went to many places' → 'I visited several tourist attractions'",
    "自然使用 itinerary 这个词"
  ],
  "targetVocabulary": ["itinerary"],
  "targetGrammar": null,
  "correctionTarget": null,
  "shouldAskFollowUp": true,
  "followUpTopic": "Ask about their favorite destination"
}
```

**为什么用 LLM 而不是规则？** 策略选择是多维度的语义判断（评估结果 + Agenda + 历史 + 阶段），规则写不全所有组合情况。LLM 可以输出结构化 JSON，延迟 ~150ms 可接受。

#### Prompt 组装（Prompt Assembly）—— 上下文构建

v3.0 新增。纯函数，不走 LLM，将教学引擎的策略指令组装成完整 Prompt。

| 维度 | 说明 |
|---|---|
| **职责** | 将策略 JSON + 上下文组装成对话导师的完整 Prompt |
| **运行方式** | 纯函数，<1ms |
| **输入** | 策略 JSON + 场景配置 + Agenda + 对话历史 |
| **输出** | 完整 Prompt 字符串 |

**Prompt 模板结构：**

```
## System
你是 {scenario.role}，CEFR 级别 {agenda.cefrLevel}
教学风格：{scenario.style}

## Strategy
本轮策略：{strategy.strategy}
教学指令：
{strategy.teachingInstructions}

目标词汇：{strategy.targetVocabulary}
纠正目标：{strategy.correctionTarget}

## Context
对话历史：
{conversationHistory}

Agenda 焦点：{agenda.activeFocus}

## Response
根据上述策略生成回复。
```

**设计优势：**
- **Prompt 版本化管理**：模板可以 A/B 测试
- **可观测**：每次调用的完整 Prompt 可以落库
- **模板复用**：不同策略用同一个模板骨架

#### 对话导师（Conversation Tutor）—— 对话生成核心

接收组装好的 Prompt，生成自然流畅的对话回复。

| 维度 | 说明 |
|---|---|
| **职责** | 基于组装好的 Prompt 生成对话回复 |
| **运行方式** | 主线中，Prompt 组装完成后运行 |
| **模型** | Demo: Claude Opus 4.8 / Prod: DeepSeek-V4-Pro |
| **延迟预算** | 流式首 token 200-400ms |

**v3.0 职责简化：**
- 不再自行决策教学策略（由教学引擎负责）
- 不再自行组装 Prompt（由 Prompt 组装负责）
- 专注于一件事：基于给定 Prompt 生成高质量对话

关键设计：**绝不说 "Let me correct your grammar..."**，纠正像真人一样自然融入。

#### 教学策略师（Teaching Strategist）—— 主动引导核心

异步运行，管理话题节奏和教学议程。

| 维度 | 说明 |
|---|---|
| **职责** | 管理话题节奏，主动推送教学点，评估是否该收尾 |
| **运行频率** | 异步，每 5-8 轮或检测到阶段转换时机 |
| **模型** | Demo: Claude Opus 4.8 / Prod: DeepSeek-V4-Pro |

**职责拆分：**

| 决策维度 | 实现方式 |
|---|---|
| 进度、疲劳度、覆盖度计算 | **纯规则** — 不需要 LLM |
| activeFocus 选择 | **LLM** — 结构化输出 |
| shouldWrapup 判断 | **LLM 建议 + 规则阈值兜底** |
| difficultyDelta 微调 | **规则** — 基于评分趋势线性映射 |

#### 安全守卫（Guard）—— 内容安全检查

最后一道防线，检查对话导师输出是否安全合规。

| 维度 | 说明 |
|---|---|
| **策略** | 规则为主 + LLM 兜底 |
| **模型** | Demo: GPT-5.5 Instant / Prod: GLM-4.7-Flash（免费） |
| **检查项** | 幻觉、不当内容、理解混乱、语言不匹配、话题偏离 |

#### CODE_SWITCH 处理（母语插入检测）

超前判断线检测用户借用母语（中文）表达的场景。这不是错误，而是最佳的教学时机——用户主动暴露了自己的词汇缺口。

**检测方式：**

```
超前判断线 — 文本评估器 LLM 分析:
  transcript 包含 Unicode 一-鿿 (中文字符)
    ├─ 中文 < 10 字 → CODE_SWITCH (minor, 单个词/短语不会说)
    └─ 中文 ≥ 10 字 → CODE_SWITCH (major, 整句切回中文)
  → 大问题 → 触发打断

对话导师 — 接收教学引擎策略后生成回复:
  教学引擎输出 strategy = "主动纠错" + teachingInstructions 包含:
    - chinesePhrase: 用户说的中文原文
    - intendedMeaningEn: 想表达的英文含义
    - naturalEnglish: 地道的英文表达
    - cefrMatchedEnglish: 匹配当前级别的简化版
    - teachingApproach:
        "quick_swap"        → 简单词，直接给词就过 (A2-B1)
        "model_first"       → 示范后用一遍，自然巩固 (B1-B2)
        "explain_then_model" → 先解释再示范 (B2-C1，文化词/成语)
```

**三种教学策略：**

| 策略 | 适用场景 | 用户压力 | 示例 |
|---|---|---|---|
| quick_swap | 简单词汇缺口，A2-B1 | 低 — 给词就过 | "纠结"→"torn" |
| model_first | 地道表达/短语，B1-B2 | 中 — 示范后自然重复 | "性价比"→"value for money" |
| explain_then_model | 文化词/成语，B2-C1 | 中等 — 先理解再学习 | "骑虎难下"→"between a rock and a hard place" |

**对 ASR 的依赖：** ASR 需支持中英混合识别（Demo: Deepgram Nova-3 multilingual 模式；Prod: 阿里云/讯飞原生支持）。

**关键设计原则：** 绝不否定用户使用母语（"Please speak English"），而是把母语插入视为珍贵的教学信号。用户肯说、敢说比说对更重要。

### 3.3 核心功能映射

| 核心功能 | 主要负责 Agent | 实现方式 |
|---|---|---|
| 练中带教 | 教学引擎 + 对话导师 + 教学策略师 | 教学引擎选策略，Prompt 组装注入指令，对话导师生成回复 |
| 流畅度评估 | 文本评估器 + 发音评估器 | 主线大段停顿后并行运行，会话结束汇总报告 |
| 智能打断纠错 | **超前判断线 + 文本评估器 + 教学引擎 + 对话导师** | 超前判断线边听边分析 → 大问题打断 → 教学引擎选策略 → 对话导师纠正 |
| 主动引导 | **教学策略师** | 管理话题节奏，主动推送话题转换和新教学点 |

### 3.4 架构决策：为什么选择多 Agent Pipeline 而非单 LLM

> 一个自然的问题是：这些 Agent 是否真的必要？能否用 RAG + 单 LLM 替代？本节从业务场景出发给出评估。

**当前"多 Agent"的实质**

我们当前的架构并非学术界那种多 Agent 协作（多个 LLM 互相辩论/投票）。实际每轮的 LLM 调用分布如下：

| 组件 | 是否 LLM | 每轮调用 | 说明 |
|---|---|---|---|
| 停顿监测 | 规则 | — | 纯信号处理，非 Agent |
| Agent 打断决策 | 规则 | — | 纯规则引擎，非 Agent |
| 发音评估器 | API | 1 次 | Azure Speech，非 LLM |
| 文本评估器 | LLM | 1 次 | 轻量模型即可 |
| 对话导师 | LLM | 1 次 | 核心，需最强模型 |
| 安全守卫 | 规则 + LLM | 0-1 次 | 免费模型兜底 |
| 教学策略师 | LLM | 每 5-8 轮 1 次 | 异步，不阻塞 |

**本质上是一个 pipeline，每轮 2 次 LLM 调用**（文本评估 + 对话生成），外加一个低频率的异步教学策略师。

**RAG + 单 LLM 方案**

```
ASR transcript → RAG 注入上下文 → 单 LLM → TTS
                    ↑
            (场景配置 + 教学议程 + 用户档案 + 近期错误)
```

一个 prompt 同时承担：语言评估 + 对话生成 + 教学嵌入 + 安全检查。

**对照核心约束对比**

| 维度 | 多 Agent Pipeline | RAG + 单 LLM |
|---|---|---|
| **延迟** | 评估器 ∥ 发音评估并行，~500ms 取最慢 | LLM 先评估再生成，串行 ~500-800ms |
| **总延迟** | **~600-800ms** | ~700-1000ms |
| **模型成本** | 分级用模型：评估用 Flash，对话用 Opus | **全用最贵模型**（评估也被迫用 Opus） |
| **Prompt 复杂度** | 每个 Agent 的 prompt 简短聚焦 | 一个巨型 prompt，包含评估规则 + 教学策略 + 安全规则 |
| **迭代维护** | 改评估逻辑不影响对话质量 | 改评估提示可能意外影响对话风格 |
| **调试定位** | 可定位到具体 Agent | 黑盒，分不清哪个环节出问题 |
| **模型切换** | 可为不同任务选不同模型 | 绑死在一个模型上 |
| **架构复杂度** | 较高 | 低 |
| **上下文一致性** | 中（评估和生成分离） | 优（LLM 看到一切） |

**为什么选择多 Agent Pipeline：三个决定性因素**

1. **延迟是语音场景的第一指标。** 评估并行化省下的 200-300ms 对对话自然度有可感知的影响。单 LLM 方案中，模型需要在"评估模式"和"对话模式"之间切换注意力，即便是一次生成，输出质量也会因任务混合而下降。

2. **成本分级是规模化前提。** Demo 阶段差异不明显，但 1000 并发时，文本评估用 Flash 模型（$0.14/M tokens）vs 用 Opus（$15/M tokens），单次调用成本相差 ~100 倍，规模化后不可接受。

3. **我们的"多 Agent"本质上是关注点分离的 pipeline**，不是真正的多智能体协作，复杂度可控。唯一值得讨论的简化是把安全守卫合并进对话导师的 system prompt，但守卫用免费模型（GLM-4.7-Flash），独立出来不增加成本且更安全。

---

## 4. 状态与数据流

### 4.1 LangGraph State 结构

```
┌─ Turn Input ─────────────────────────────────┐
│ transcriptText, isFinal, roundIndex           │
├─ Evaluation (评估器并行输出) ──────────────────┤
│ textEvaluationResult (语法错误 + 纠正建议)      │
│ pronunciationScores[] (accuracy/fluency/...)  │
├─ Teaching Engine (教学引擎输出) ──────────────┤
│ strategy (回答问题/主动纠错/表达升级/追问引导)   │
│ teachingInstructions[] (JSONB)                │
│ targetVocabulary[]                            │
│ correctionTarget                              │
├─ Prompt Assembly ────────────────────────────┤
│ assembledPrompt (完整 Prompt 字符串)           │
├─ Conversation (对话导师输出) ─────────────────┤
│ conversationHistory[] (最近 20 轮 sliding)    │
│ aiResponse (最终回复文本)                     │
│ corrections[] (本轮实际纠正内容)              │
├─ Guard ──────────────────────────────────────┤
│ guardRetries, guardVerdict                    │
├─ Session Meta ───────────────────────────────┤
│ sessionId, userId, scenario, cefrLevel        │
│ sessionPhase (warmup/core/wrapup)             │
├─ Teaching Context ───────────────────────────┤
│ currentAgenda (Redis 的快照引用)               │
└──────────────────────────────────────────────┘
```

### 4.2 数据流全景

```
每轮输入: ASR 流式转录 (WebSocket 分片)
    │
    ├─ 超前判断线（完全独立并行管道）
    │   每 1-2 句 或 每 4 秒 触发:
    │     文本评估器 → 判断是否打断
    │       ├─ 大问题 → 找自然断点打断 → 跳到教学引擎
    │       ├─ 不需要 → 继续监听
    │       └─ 超时 (>4s) → 放弃
    │
    └─ 主线（正常推进）
        等待大段停顿 (≥800ms) → 文本锁定 (Finalized)
            │
            ├─ 文本评估器 (LLM, 300-500ms)  ─┐
            └─ 发音评估器 (API, 200-500ms)  ─┤  两者并行 ~500ms
                                             │
            ├─ 教学引擎 (LLM, ~150ms)        │  策略决策
            │   输入: 评估结果 + Agenda + 历史  │
            │   输出: 策略 JSON                │
            │                                │
            ├─ Prompt 组装 (函数, <1ms)       │
            │                                │
            ├─ 对话导师 (LLM, ~300ms 首 token) │
            │                                │
            ├─ 安全守卫 → TTS → WebSocket 回传 │
            │                                │
            └─ 旁路: 策略 JSON 落库 (teaching_decisions)

异步旁路: 教学策略师 (每5-8轮) → 更新 Redis Agenda → 教学引擎读取

存储:
  - LangGraph State → PG (checkpointer, 自动)
  - 完整对话历史 → PG (recordings 表)
  - Teaching Agenda → Redis (高频读写)
  - 策略决策 → PG (teaching_decisions 表)
  - Learner Profile → PG (会话结束后更新)
```

### 4.3 存储分层

| 数据 | 存储位置 | 读写频率 | 说明 |
|---|---|---|---|
| LangGraph State | PG (LangGraph Checkpointer) | 每轮写 | 断点恢复 |
| 对话历史(最近20轮) | State 内存 | 每轮读写 | 上下文窗口 |
| 对话历史(完整) | PG recordings | 每轮写 | 用于长程分析 |
| Teaching Agenda | Redis | 5-8轮写 / 每轮读 | 高频，低延迟 |
| 发音评分 | State 累加 | 每轮写 | 会话结束批量落 PG |
| 语法错误 | State 累加 | 每轮写 | 会话结束批量落 PG |
| 用户档案 | PG learner_profiles | 会话结束写 | 知识状态持久化 |

---

## 5. 实时性与延迟策略

### 5.1 延迟预算

v3.0 新增教学引擎（~150ms）和 Prompt 组装（<1ms），正常轮次总延迟从 ~800ms 增至 ~950ms，换来策略可观测性和可调试性。

**中断场景（超前判断线触发打断）：**

```
用户说话过程中，超前判断线每 1-2 句 或 每 4 秒 触发:
    │
    ├─ 文本评估器分析已说内容                      300-500ms
    ├─ 判断是否打断 (大问题 → 打断)
    ├─ 等用户自然断点 (句末/停顿 >150ms)           ~150-500ms
    ├─ 教学引擎选策略                              ~150ms
    ├─ Prompt 组装                                 < 1ms
    ├─ 对话导师生成救场文本                         ~200ms
    ├─ TTS 首帧 (Cartesia Sonic 3.5)               40-50ms
    │
    └─ 用户听到 AI 打断语音                        ~1-2s
```

**正常轮次（大段停顿后，评估→策略→生成→回复）：**

```
用户说完一句话 (停顿 ≥ 800ms) → 文本锁定
    │
    ├─ 文本评估器 (LLM)            300-500ms  ┐
    └─ 发音评估器 (Azure Speech)   200-500ms  │ 两者并行 ~500ms
                                              │
    ├─ 教学引擎 (LLM)              ~150ms     │ 策略决策
    ├─ Prompt 组装 (函数)          < 1ms      │
    ├─ 对话导师 首句 token         200-400ms  ← 开始流式
    ├─ TTS 首帧 (Cartesia / Fun-TTS) 100-200ms ← 开始播放
    │
    └─ 用户听到 AI 回应首帧         ~950ms ✅

注: 评估器并行取最慢 (~500ms)，教学引擎串行叠加 ~150ms。相比 v2.0 (~600-800ms) 多了 ~150ms，换来策略可观测性。
```

### 5.2 五个核心策略

#### 策略 1：流式输出 + TTS 边生成边播放

```
对话导师 产出 token
    │
    ├─ token → 攒够一个句子 → TTS stream → 首帧到用户
    │
    └─ 继续生成后续 token（不阻塞 TTS 播放）
```

用户感知延迟从 2.5-4s 压缩到 ~1.0s。

#### 策略 2：评估并行化

文本评估器 + 发音评估器两者并行运行，都只需 finalized transcript。教学引擎接收全部结果后做策略决策。

```
ASR final ─┬→ 文本评估器 ────→ textEvaluation ─┐
            └→ 发音评估器 ────→ pronScores      ─┤
                                                ↓
                                           教学引擎决策
                                                ↓
                                           Prompt 组装
                                                ↓
                                           对话导师生成
```

瓶颈是评估器两者中最慢的（~500ms）+ 教学引擎（~150ms），而非评估器之和。

#### 策略 3：超前判断线（实时打断）

不同于被动等待用户结束说话，超前判断线在用户说话过程中就开始分析：

```
ASR interim 持续产出文本
    │
    ├─ 触发条件: 积累 1-2 个完整句子 或 距上次分析 4 秒
    │
    ├─ 文本评估器分析已说内容
    │
    ├─ 大问题 (严重语法错误/中文求助/卡顿循环)
    │   → 等自然断点打断 → 教学引擎 → 对话导师 → TTS
    │
    ├─ 不需要打断 → 继续监听
    │
    └─ 超时 (>4s) → 放弃，不追溯
```

核心约束：超前判断线完全独立于主线，不影响主线正常推进。

#### 策略 4：音频中断处理（Barge-in）

```
AI 正在说话时用户插话:
  ├─ AI 说完 < 30%  → 立即停止，开始听取
  ├─ AI 说完 30-70% → 等 300ms，用户还在说明停止
  └─ AI 说完 > 70%  → 不停止，说完
```

客户端 VAD 检测到用户说话 → WebSocket 发 `barge_in` 信令 → 服务端停止 TTS 推送。

#### 策略 5：文本锁定（Finalized）

当系统判断一句话说完时（大段停顿 ≥ 800ms），给该句打上 Finalized 标签：
- ASR 结果已确定，不再变更
- 可安全进入后续分析链路
- 避免半句内容反复触发下游逻辑

---

## 6. 会话生命周期

### 6.1 完整流程

```
[Init] → [Warmup (2-3轮)] → [Core (N轮对话循环)] → [Wrapup (2-3轮)] → [Report]
```

**Init:** 创建 session → 加载场景 + 用户档案 → Teaching Strategist 生成初始 Agenda → AI 开场白（主动带入场景）

**Warmup (2-3轮):** 降低难度，建立信心，几乎不纠错

**Core (N轮):** 主教学循环，停顿监测 + Agent 打断决策 + 对话导师 + 异步评估

**Wrapup (2-3轮):** Teaching Strategist 触发结束条件 → 自然收尾，不突兀

**Report:** 汇总评估 → 发音分析 + 语法分布 + 提升建议 + 流利度趋势

### 6.2 教学难度递进

```
Round 1-3:  Warmup   → 简单回应，建立语境
Round 4-8:  Core-1   → 引入教学点 1（如：过去时态）
Round 9-14: Core-2   → 引入教学点 2（如：比较级）
Round 15-:  Wrapup   → 自然收尾
```

### 6.3 结束条件

Teaching Strategist 触发 Wrapup 的条件（满足任一）：

- 本轮话题已充分覆盖
- 会话时长接近目标（如 15-20 分钟）
- 用户疲劳指标持续上升（fatigue > 0.7）
- 教学议程中待覆盖项已穷尽

### 6.4 断点恢复

```
异常断连 → PG Checkpointer 保留最后状态
    │
    └─ 用户重连:
         ├─ 恢复 LangGraph State (PG)
         ├─ 恢复 Teaching Agenda (Redis)
         ├─ 恢复完整对话历史 (PG)
         └─ Conversation Tutor: "Let's continue..."
```

---

## 7. 场景与教学议程模型

### 7.1 场景结构

每个场景定义 AI 角色、教学阶段、教学目标、对话参数：

```
场景: ielts-part2-describe-a-trip
类别: ielts
AI角色: 友善的雅思考官
目标时长: 15分钟

教学阶段:
  phase-1 (Warm-up):
    目标:
      词汇: [travel, trip, destination]
      功能: [简单描述经历]
    引导: 2-3 个简单问题
    覆盖权重: 0.15

  phase-2 (Topic Card):
    目标:
      词汇: [itinerary, accommodation, sightseeing, local cuisine]
      语法: [past simple, past continuous]
      功能: [详细叙述经历，时间顺序组织]
    引导: 话题卡片 → 1分钟准备 → 1-2分钟独白
    覆盖权重: 0.40

  phase-3 (Follow-up):
    目标:
      词汇: [impression, cultural difference, memorable]
      语法: [present perfect, comparatives]
      功能: [表达感受，比较分析]
    引导: 基于独白追问3-5个问题，逐步加深
    覆盖权重: 0.35

  phase-4 (Wrap-up):
    目标: 总结表现
    引导: 自然收尾 + 反馈
    覆盖权重: 0.10
```

### 7.2 教学议程动态模型

Teaching Strategist 维护并周期性更新 Teaching Agenda（存储在 Redis）：

```
TeachingAgenda:
  进度:
    currentPhase, phaseProgress, overallProgress
    roundsInCurrentPhase

  当前焦点:
    activeFocus.vocabulary[]     (本轮要引入/强化的词汇)
    activeFocus.grammarPoint     (本轮重点语法)
    activeFocus.functionGoal     (本轮练习功能)

  用户快照:
    recentPronunciationAvg       (近5轮发音均分)
    recentErrorDensity           (近5轮错误密度)
    engagement (high/normal/low)
    fatigueIndicator (0-1)

  决策:
    difficultyDelta              (-0.2~+0.2，相对CEFR的微调)
    correctionFrequency (low/normal/high)
    shouldWrapup (bool)
    nextPhaseTransition?         (建议跳转阶段)

  台账:
    coveredVocabulary[]          (已覆盖词汇)
    coveredGrammar[]             (已覆盖语法点)
    userErrorsByType{}           (错误类型→次数)
    userStrengths[]              (已观察强项)
    pendingTopics[]              (待覆盖话题)
```

---

## 8. 记忆与存储体系

### 8.1 三层记忆模型

```
┌─ 短期记忆 (会话内) ────────────────────────────────────┐
│ Teaching Agenda (Redis)                               │
│ 生命周期: 单次会话                                       │
│ 内容: activeFocus / phaseProgress / fatigue / errors  │
│ 消费方: 对话导师 (每轮读取)                               │
│ 生产方: 教学策略师 (每5-8轮写入)                         │
└──────────────────────────────────────────────────────┘
                          │ 会话结束
                          ▼
┌─ 中期记忆 (跨会话) ────────────────────────────────────┐
│ Learner Profile (PostgreSQL)                          │
│ 生命周期: 用户生命周期，持续更新                          │
│ 内容: CEFR级别 + 词汇掌握度 + 语法弱项 + 发音弱点       │
│ 消费方: 教学策略师 (会话初始化时读取)                     │
│ 生产方: 会话结束 → Report → 增量更新 Profile             │
└──────────────────────────────────────────────────────┘
                          │ 每次会话结束
                          ▼
┌─ 长期记忆 (学习轨迹) ──────────────────────────────────┐
│ Learning Records (PostgreSQL)                         │
│ 生命周期: 永久                                          │
│ 内容: 每次会话的评估报告 + 趋势快照                       │
│ 消费方: 进度页面 / 趋势分析 / 自适应难度                  │
│ 生产方: 会话结束汇总                                     │
└──────────────────────────────────────────────────────┘
```

### 8.2 Learner Profile 数据模型

```
LearnerProfile:
  基础:
    userId
    cefrLevel           (A1-C2, 初始值由用户自评或 placement test)
    cefrSubScores:
      vocabulary        (A1-C2)
      grammar           (A1-C2)
      pronunciation     (A1-C2)
      fluency           (A1-C2)

  词汇掌握 (JSONB, key=word):
    vocabularyMastery:
      "itinerary":      { status: "learning" | "familiar" | "mastered"
                          firstSeen: timestamp
                          lastReviewed: timestamp
                          errorCount: 3 }

  语法弱项 (JSONB, key=grammar_point):
    grammarWeaknesses:
      "past_tense":     { errorRate: 0.35       // 35% 错误率
                          lastSessionCount: 2
                          trend: "improving" }

  发音弱点 (JSONB, key=phoneme):
    pronunciationWeaknesses:
      "/θ/":            { errorRate: 0.60
                          alternativeSpoken: "/s/"
                          lastAssessed: timestamp }

  学习统计:
    totalSessions: 12
    totalPracticeMinutes: 156
    lastSessionDate: timestamp
    streakDays: 5
```

**设计要点：**
- 词汇/语法/发音三个维度用 JSONB 存储，避免表爆炸（一个用户可能有几百个词汇状态）
- 每个条目带 `trend` 字段（improving / stable / declining），用于自适应难度
- 不是考试评分，而是**通过对话自然观察累积**的画像
- 词汇掌握状态三阶：learning（首次接触）→ familiar（能识别但易错）→ mastered（稳定使用）

### 8.3 课程体系

**层级关系：**

```
课程 (Course)           ← 用户选择的学习路径，如"雅思口语"
  └─ 阶段 (Stage)       ← 课程内有序的学习阶段
       └─ 场景 (Scenario) ← 阶段内的具体练习场景
            └─ 会话 (Session) ← 一次 15 分钟的对话练习
```

**课程结构：**

```
Course:
  courseId: "ielts-speaking-track"
  title: "雅思口语专项"
  targetCefr: B1-B2
  prerequisites: []

  stages: [
    {
      stageId: "ielts-stage-1"
      title: "Part 1 基础问答"
      scenarios: ["ielts-p1-hometown", "ielts-p1-work-study", "ielts-p1-hobbies"]
      unlockCondition: null   // 第一阶段无前置
    },
    {
      stageId: "ielts-stage-2"
      title: "Part 2 话题独白"
      scenarios: ["ielts-p2-trip", "ielts-p2-person", "ielts-p2-event"]
      unlockCondition: { type: "complete_stage", stageId: "ielts-stage-1" }
    },
    {
      stageId: "ielts-stage-3"
      title: "Part 3 深度讨论"
      scenarios: ["ielts-p3-opinion", "ielts-p3-compare", "ielts-p3-abstract"]
      unlockCondition: {
        type: "complete_stage", stageId: "ielts-stage-2"
        AND: { cefrSubScore: { vocabulary: ">=B1" } }
      }
    }
  ]
```

**阶段解锁条件类型：**

| 条件类型 | 说明 | 示例 |
|---|---|---|
| complete_stage | 完成前置阶段的所有场景 | stage-2 需完成 stage-1 |
| cefrSubScore | 子能力达到阈值 | 词汇需 ≥ B1 才能进入深度讨论 |
| practice_minutes | 累计练习时长 | 至少 60 分钟练习 |

> 用户也可以直接选场景（自由练习模式），不强制走课程路径。课程体系是可选的学习路径，不是唯一入口。

### 8.4 Learning Record（学习轨迹）

每次会话结束生成一条记录：

```
LearningRecord:
  sessionId
  userId
  scenarioId / courseId / stageId
  startedAt, endedAt, durationMinutes
  cefrLevel (会话时的级别)

  评估汇总:
    pronunciationAvg: 78
    fluencyAvg: 72
    grammarErrorDensity: 0.15      // 每句平均错误数
    topGrammarErrors: [{type: "past_tense", count: 5}, ...]
    topPhonemeErrors: [{phoneme: "/θ/", count: 8, actual: "/s/"}, ...]

  行为数据:
    totalTurns: 22
    codeSwitchCount: 3             // 用户切中文次数
    stuckCount: 5                  // 用户卡顿次数
    averageResponseLength: 8.5     // 用户平均回复词数
    teacherInterruptCount: 4       // AI 打断用户次数
    userInterruptCount: 1          // 用户打断 AI 次数

  教学覆盖:
    vocabularyCovered: ["itinerary", "accommodation", ...]
    grammarPointsCovered: ["past_tense", "present_perfect"]
    phaseReached: "core-2"

  趋势快照:
    fluencyTrend: "improving"      // vs 上次会话
    errorRateTrend: "declining"
```

### 8.5 数据流转全景（含记忆层）

```
会话初始化:
  ├─ 加载 Course + Stage + Scenario 配置
  ├─ 加载 Learner Profile (PG)
  ├─ 教学策略师读取 Profile → 生成初始 Agenda → 写 Redis
  └─ 对话导师读取 Agenda + Profile → 生成开场白

会话中 (每轮):
  └─ 对话导师读取 Redis Agenda (短期记忆)
      (Profile 不每轮读，太慢)

会话结束:
  ├─ 汇总评估数据 → Report
  ├─ Report → 更新 Learner Profile (增量合并)
  │   例: vocabularyMastery["itinerary"].errorCount += 本轮错误数
  │       lastReviewed = now
  │       若 errorCount == 0 且之前 status="learning" → upgrade to "familiar"
  ├─ Report → 写入 Learning Record (新行)
  └─ 更新 UserCourseProgress

下次会话:
  └─ 教学策略师看到更新后的 Profile → Agenda 自动避开已掌握的词汇
     → 强化弱项语法 → 调整难度
```

### 8.6 数据库表总览

| 表 | 存储 | 用途 | 读写频率 |
|---|---|---|---|
| `users` | PG | 用户基础信息、CEFR 初始值 | 低频 |
| `sessions` | PG | 会话元信息 | 会话级 |
| `recordings` | PG | 完整对话历史 | 会话级写，低频读 |
| `learner_profiles` | PG | 用户语言能力画像 (JSONB) | 会话始末读写 |
| `learning_records` | PG | 每次会话的评估汇总 | 会话结束写 |
| `courses` | PG | 课程定义 | 低频读 |
| `scenarios` | PG | 场景定义（含 TeachingPhase[]） | 低频读 |
| `course_stages` | PG | 课程阶段 + 场景关联 | 低频读 |
| `user_course_progress` | PG | 用户课程进度 | 会话结束写 |
| `teaching_decisions` | PG | 教学引擎策略决策记录 | 每轮写 |
| `teaching_agenda` | Redis | 会话内高频读写 | 每轮读，每 5-8 轮写 |

### 8.7 关于是否需要向量数据库

**不需要。** 原因：

- 词汇/语法掌握不是语义检索问题，是结构化的 key-value 追踪
- 对话历史检索用 PG 全文搜索足够（按 sessionId + userId 精确查）
- 如果未来需要"找到用户所有说过包含 past tense 错误的句子"，PG 的 JSONB 查询就够了
- 如果未来需要 RAG（如"根据用户历史推荐下一个练习话题"），可以先尝试 PG 的 embedding 扩展（pgvector），再考虑独立向量库

---

## 9. 核心功能实现逻辑

### 9.1 CF-001：场景化对话教学

**场景选择 → 会话初始化 → 教学阶段递进**

**步骤 1：用户选择场景 + CEFR 级别**

场景覆盖两类用户群体，每类 3 个场景：

| 类别 | 场景 | 典型角色 |
|---|---|---|
| 生活类 | Daily English | 朋友闲聊日常 |
| 生活类 | Travel | 问路、订酒店、点餐 |
| 生活类 | Business | 会议讨论、邮件沟通 |
| 备考类 | IELTS Speaking Part 2 | 雅思口语第二部分 |
| 备考类 | TOEFL Independent Task | 托福独立口语 |
| 备考类 | Interview Practice | 英文面试模拟 |

**步骤 2：服务端加载初始化数据**

```
加载:
  ├─ ScenarioConfig: AI角色(personal)、教学阶段(TeachingPhase[])、
  │   教学目标(objectives)、开场白模板(openingPrompt)
  ├─ LearnerProfile: 已知词汇(knownVocab)、弱项语法(weakGrammar)、
  │   历史评分记录
  └─ 新建 Session → 写入 PG
```

**步骤 3：Teaching Strategist 生成初始 Agenda**

```
初始 Agenda:
  ├─ currentPhase: phase-1 (Warm-up)
  ├─ difficultyDelta: 0 (基于 CEFR 基准)
  ├─ activeFocus: Phase 1 的目标词汇 + 语法点
  ├─ correctionFrequency: low (Warmup 几乎不纠)
  └─ targetDuration: 15分钟
  写入 Redis
```

**步骤 4：Conversation Tutor 生成开场白**

```
输入: ScenarioConfig.openingPrompt + 用户 CEFR + Agenda
输出: 自然带入场景的第一句话

示例 (Business / B1):
  "Let's practice a business meeting today. Imagine we're discussing
   next quarter's marketing plan. What do you think we should focus
   on first?"
→ TTS 播放开场白 → 会话开始，AI 不等用户开口先带队
```

**步骤 5：教学阶段自动递进**

```
Warmup (2-3轮):
  目标: 建立信心，建立语境
  特点: 对话导师宽松模式，几乎不纠错
  难度: 低于用户 CEFR 基准

Phase-1 ~ Phase-N (核心教学):
  目标: 每个 Phase 有独立的词汇/语法/功能目标
  切换条件: phaseProgress > phase.coverageWeight
  由 Teaching Strategist 自动触发

Wrapup (2-3轮):
  触发条件: overallProgress > wrapupThreshold 或
           会话时长接近目标 或 fatigue > 0.7
  特点: 自然收尾 + 总结反馈
```

**关键设计约束：**

| 约束 | 说明 |
|---|---|
| 练中带教 | 不设独立预习环节，教学点融入对话自然传递 |
| 场景驱动 | 每个场景有结构化的 TeachingPhase[]，不是一段 prompt |
| 难度匹配 | 基于 CEFR + 用户档案，Teaching Strategist 动态微调 ±0.2 |
| 自然开场 | AI 主动带入场景，不等用户开口 |

### 9.2 CF-002：口语流畅度评估

**每轮异步累积 → 会话结束汇总 → 生成评估报告**

**步骤 1：Pronunciation Evaluator（每轮，异步）**

```
输入: 用户音频 + ASR 转录文本
↓
调用 Azure Speech Pronunciation Assessment:
  accuracy       (发音准确度 0-100)
  fluency        (流利度 0-100)
  completeness   (完整度 0-100)
  prosody        (韵律 0-100)
  overall        (综合 0-100)
  phonemeErrors  (音素级: word / expected / actual)
↓
写入 State.pronunciationScores[] (累加，不阻塞 AI 回复)
```

**步骤 2：Language Evaluator（每轮，异步）**

```
输入: 用户转录文本 + CEFR 级别
↓
LLM 检测语法/用词错误:
  错误类型: tense / article / preposition / subject-verb /
            plural / word-order / word-choice / other
  严重度: minor / moderate / critical
  最多 5 个/轮
↓
写入 State.grammarErrors[] (累加)
```

**步骤 3：会话结束生成 Report**

```
汇总全 Session:
├─ 整体表现评级:
│   综合 pronunciationScores 均值 + grammarErrors 密度
│   → Excellent / Good / Needs Improvement / Beginner
│
├─ 发音分析:
│   统计音素级错误频率，输出 Top 3 最需改善的音素
│   例: "你的 /θ/ 音经常发成 /s/，建议练习 th 咬舌音"
│
├─ 语法词汇:
│   统计错误类型分布，输出 Top 2 最需加强的语法点
│   例: "过去时态错误占比 35%，建议重点练习不规则动词变化"
│
├─ 流利度趋势:
│   按时间分段: Warmup vs Core vs Wrapup 各阶段对比
│   判断是否有进步趋势
│
└─ 下次练习建议:
    Teaching Strategist 汇总 + LLM 生成个性化建议
    例: "建议下次重点练习雅思 Part 3 的对比论述结构"
```

**四个评估维度：**

| 维度 | 评测方式 | 说明 |
|---|---|---|
| 准确度 | Azure 音素级对比 | 每个音标发得对不对 |
| 流利度 | 停顿频率 + 语速 + 填充词密度 | 话说的顺不顺 |
| 完整度 | 是否表达完整意思 | 有没有中途放弃不说了 |
| 韵律 | 语调、重音、节奏 | 不是机器人的 flat tone |
| 语法词汇 | LLM 检测 | 错误密度 + 用词准确度 |

**关键设计约束：**

| 约束 | 说明 |
|---|---|
| 异步评估 | 评估器与对话回复并行，评估结果供本轮对话导师综合使用 |
| 不是考试 | 评估是服务教学的，反馈以鼓励为主 |
| 趋势 > 单点 | 会话内对比（Warmup vs Core）比绝对值更有意义 |
| 中文解释 | 发音/语法反馈用中文，降低理解门槛 |

### 9.3 CF-003：智能打断纠错

超前判断线（实时打断）+ 教学引擎（策略决策）+ 对话导师（生成）。

**设计原则：** 打断检测在超前判断线完成，策略决策在教学引擎完成，对话生成在对话导师完成。三层职责清晰分离。

**超前判断线：边听边分析**

```
ASR 流式产出 interim 文本
    │
    ├─ 触发条件: 每积累 1-2 个完整句子 或 每 4 秒
    │
    ├─ 文本评估器分析已说内容 (300-500ms)
    │   检测: 语法错误 / 中文求助 / 卡顿循环 / 表达不地道
    │
    ├─ 判断是否打断:
    │   ├─ 大问题 (严重语法错误/中文求助/明显卡顿循环)
    │   │   → 等用户自然断点 (句末/停顿 >150ms) → 打断
    │   ├─ 不需要打断 → 继续监听
    │   └─ 超时 (>4s 未返回) → 放弃，不追溯
    │
    └─ 打断后: 跳到教学引擎 → Prompt 组装 → 对话导师 → TTS
```

**核心约束：超前判断不能影响主线。**

| 规则 | 说明 |
|---|---|
| 完全并行 | 超前判断线和主线共享 ASR 流，各自独立运行，互不等待 |
| 可选打断 | 超前判断线只能"建议"打断，不能"阻止"主线推进 |
| 超时放弃 | 分析超过 4 秒未返回 → 放弃，不影响主线 |

**主线：大段停顿后完整评估 + 策略决策**

```
大段停顿 (≥800ms) → 文本锁定 (Finalized)
    │
    ├─ 文本评估器 ∥ 发音评估器 (~500ms 并行)
    │
    ├─ 教学引擎 — 策略决策 (LLM, ~150ms)
    │   输入: 评估结果 + Agenda + 对话历史
    │   输出: 策略 JSON (回答问题/主动纠错/表达升级/追问引导)
    │
    ├─ Prompt 组装 (函数, <1ms)
    │
    └─ 对话导师 — LLM 流式生成 (~300ms)
```

**教学引擎四种策略：**

| 策略 | 触发条件 | 示例 |
|---|---|---|
| 回答问题 | 用户提问或求助 | "How do you say 性价比?" |
| 主动纠错 | 评估器发现错误 + 适合当前阶段 | "I goed" → "I went" |
| 表达升级 | 表达正确但不够地道 | "I like it" → "I'm really into it" |
| 追问引导 | 用户表达简短/Agenda 需要深化 | "What made that trip special?" |

**策略决策示例：**

```
示例 1: 正常表达，偶有填充词
  用户: "I think... um... the best way is to practice more."
  评估: 无重大错误，1 个 minor 语法问题
  策略: 回答问题 (正常推进对话)
  回复: "That's a great point! What kind of practice do you find most helpful?"

示例 2: 用户说中文求助
  用户: "I think the key point is 性价比..."
  超前判断: 检测到中文 → 大问题 → 打断
  策略: 主动纠错 (CODE_SWITCH)
  回复: "Good question! We say 'value for money' — 
         so the key point is value for money."

示例 3: 表达正确但不地道
  用户: "I went to many places last summer."
  评估: 语法正确，但表达简单
  策略: 表达升级
  回复: "Nice! You could also say 'I visited several tourist attractions 
         last summer.' Where was your favorite destination?"
```

**策略落库：**

每次教学引擎决策写入 `teaching_decisions` 表：

```
teaching_decisions:
  id, sessionId, roundIndex
  strategy (回答问题/主动纠错/表达升级/追问引导)
  teachingInstructions (JSONB)
  targetVocabulary[]
  correctionTarget
  inputSnapshot (评估结果 + Agenda 快照)
  createdAt
```

用途：可观测性、A/B 测试、教学策略分析、回放复盘。

**纠错频率控制（教学引擎执行）：**

| 约束 | 规则 |
|---|---|
| Warmup 阶段 | 不选主动纠错策略 |
| 上一轮有纠正 | 本轮降低纠错频率 |
| 低级别 (A1-A2) | 只纠正 critical 错误 |
| 疲劳 > 0.6 | 仅纠正 critical |

**CODE_SWITCH 三种教学策略：**

| 策略 | 适用 | 行为 | 用户压力 |
|---|---|---|---|
| quick_swap | 简单词，A2-B1 | 给词就过，不要求复述 | 低 |
| model_first | 地道短语，B1-B2 | 示范后用一遍，自然巩固 | 中 |
| explain_then_model | 文化词/成语，B2-C1 | 先解释为什么，再示范 | 中等 |

### 9.4 CF-004：主动引导教学

Teaching Strategist 是核心承载 Agent，异步运行，管理话题节奏。

**运行时机（满足任一触发）：**

```
├─ 距上次运行已过 5-8 轮
├─ 当前阶段覆盖度 > phase.coverageWeight
├─ 用户疲劳指标持续攀升 (fatigue > 0.7)
└─ 会话时长接近目标 (如 15 分钟)
```

**每次运行流程：**

```
1. 读取数据:
   输入: 完整对话历史 (DB) + 近5轮评分 (State) +
         近5轮语法错误 (State) + 当前 Agenda (Redis) +
         场景 TeachingPlan

2. 更新 Agenda → 写入 Redis:
   ├─ 进度: phaseProgress, overallProgress, roundsInCurrentPhase
   ├─ 用户快照:
   │   recentPronunciationAvg (近5轮)
   │   recentErrorDensity (近5轮)
   │   engagement: high/normal/low (从停顿、回复长度推断)
   │   fatigueIndicator: 0-1 (停顿↑ + 回复缩短 = 疲劳↑)
   ├─ 教学决策:
   │   difficultyDelta (-0.2 ~ +0.2, 基于评分趋势)
   │   correctionFrequency (low/normal/high)
   │   shouldWrapup (LLM建议 + 规则阈值兜底)
   │   nextPhaseTransition (建议跳转阶段)
   └─ 活跃焦点:
       activeFocus.vocabulary[] (本轮引入词汇)
       activeFocus.grammarPoint (本轮重点语法)
       activeFocus.functionGoal (本轮功能目标)

3. Conversation Tutor 消费:
   下一轮读取 Agenda → 基于 activeFocus 生成回复
   → 自然嵌入目标词汇/语法/功能表达
```

**主动引导体现三个层面：**

| 层面 | 说明 | 示例 |
|---|---|---|
| 开场带队 | AI 开场白直接带入场景，不等用户 | "Let's practice a business meeting..." |
| 对话推进 | Conversation Tutor 基于 Agenda 焦点推动话题 | "What was your itinerary?" (自然嵌入目标词汇) |
| 适时收尾 | Teaching Strategist 判断时机自然结束 | "Before we wrap up, let me mention one thing..." |

**主动引导 vs 被动应答：**

| 维度 | 被动应答 (Demo) | 主动引导 (MVP) |
|---|---|---|
| 谁发起对话 | 用户 | **AI** |
| 话题推进 | 用户提问 | **Teaching Strategist 驱动** |
| 教学点引入 | 随机/无 | **Agenda 计划性引入** |
| 会话结束 | 用户离开 | **AI 判断时机自然收尾** |
| 难度调整 | 固定 CEFR | **动态微调 ±0.2** |

**关键设计约束：**

| 约束 | 说明 |
|---|---|
| Agenda 驱动 | Conversation Tutor 不自己决定教什么，从 Agenda 获取焦点 |
| 非 LLM 计算 | 疲劳度、进度、覆盖度走规则，不走 LLM |
| wrapup 双重判定 | LLM 建议 + 硬阈值兜底（防止 LLM 不合理续命） |
| 异步不阻塞 | Teaching Strategist 不阻塞对话流，只需读 Redis |

### 9.5 CF-005：实时语音交互

**WebSocket 分片传输 + 超前判断线 + 智能音频中断（Barge-in）**

**步骤 1：WebSocket 通道建立**

```
客户端 (React Native / Web) ←→ WebSocket ←→ Hono 后端
    │                           │
    ├─ 音频上行 (分片传输)       ├─ 流式 ASR 转录
    │  - PCM/Opus 编码           │  - interim (80-120ms)
    │  - 客户端 VAD              │  - final (大段停顿时)
    │                            │
    └─ 音频下行 (分片接收)       ├─ Agent 处理链
       - 流式播放                 │  - 超前判断线 + 主线
       - barge_in 信令            │  - 教学引擎 → 对话导师
                                 │
                                 └─ TTS 流式回传
```

**步骤 2：音频中断处理（Barge-in）**

```
AI 正在说话时用户插话:
  客户端 VAD 检测到用户说话
    → WebSocket 发送 barge_in 信令
    → 服务端停止 TTS 推送

  ├─ AI 说出 < 30%  → 立即停止，开始听取
  ├─ AI 说出 30-70% → 等 300ms 确认用户持续说话再停止
  └─ AI 说出 > 70%  → 不停止，说完
```

**步骤 3：客户端 VAD + 回声处理**

```
客户端音频处理:
  用户麦克风采集
      │
      ├─ VAD (语音活动检测):
      │   Web Audio API 实现
      │   判断当前帧是"语音"还是"静音"
      │   → 触发 barge_in 信令
      │
      ├─ 回声处理:
      │   MVP: 建议用户戴耳机
      │   Prod: WebRTC 原生 AEC
      │
      └─ 分片编码 → WebSocket 发送
```

**步骤 4：超前判断线与实时交互的协同**

超前判断线在用户说话过程中实时分析，发现大问题则打断：

```
ASR interim 持续产出 (用户正在说话)
    │
    ├─ 超前判断线每 1-2 句 或 每 4 秒 触发
    │   文本评估器分析已说内容
    │
    ├─ 大问题 → 等自然断点打断
    │   → 教学引擎选策略 → 对话导师生成 → TTS
    │
    ├─ 不需要打断 → 继续监听
    │
    └─ 用户大段停顿 (≥800ms) → 主线正常走完整流程
```

**步骤 5：WebSocket vs WebRTC 部署策略**

| 环境 | 方案 | 说明 |
|---|---|---|
| MVP (Demo) | **WebSocket** | 实现简单，验证教学逻辑优先 |
| Prod | **WebRTC** (LiveKit 自建 或 腾讯 TRTC) | 原生 AEC + 真双工 + 低延迟 |

**实时交互 vs 对讲机模式对比：**

| 维度 | 对讲机模式 | 实时交互 (MVP) |
|---|---|---|
| 交互模型 | 按键说话 → 松开发送 | 自由说话，随时插话 |
| 用户被中断 | 不可能 | AI 智能退让 |
| AI 被中断 | 不可能 | 用户随时插话 |
| 对话自然度 | 机械、轮流 | 像真人聊天 |
| 超前判断线价值 | 无（等用户说完再判断） | 最大化（边听边分析） |

**关键设计约束：**

| 约束 | 说明 |
|---|---|
| MVP 建议戴耳机 | WebSocket 无原生 AEC，戴耳机避免回声问题 |
| 中断规则阈值 | 30%/70% 分割点为初始值，需实测调优 |
| Prod 迁移 WebRTC | 获得原生 AEC + 真双工，Agent 逻辑不变 |

---

## 10. Model Routing（双版本）

### 10.1 LLM 选型

**MVP 阶段采用统一适配器架构：**
- 单一 `LLMAdapter` 类支持 4 个模型提供商（Anthropic / OpenAI-compatible）
- 配置驱动：通过 `config.ts` + 环境变量切换模型
- 每个 Agent 独立配置模型，支持热切换

| Agent | 默认模型 | 备选模型 | 频率 |
|---|---|---|---|
| **对话导师** 🔴 | Claude Sonnet 4.6 | DeepSeek-V4-Pro, GPT-5.5, Qwen3.7-Max | 每轮 |
| **教学引擎** 🟡 | Claude Sonnet 4.6 | DeepSeek-V4-Pro, GPT-5.5, Qwen3.7-Max | 每轮（~150ms） |
| **教学策略师** 🟡 | DeepSeek-V4-Pro | Claude Sonnet 4.6, GPT-5.5, Qwen3.7-Max | 每 5-8 轮 |
| **文本评估器** 🟢 | GPT-5.5 | DeepSeek-V4-Pro, Claude Sonnet 4.6, Qwen3.7-Max | 每轮 |
| **发音评估器** 🟡 | Azure Speech | Azure Speech (中国区) 或 驰声 | 每轮 |
| **超前判断线** 🟢 | Qwen3.7-Max + 规则引擎 | 其他 LLM + 规则引擎 | 每 1-2 句 / 4s |
| **安全守卫** 🟢 | GPT-5.5 | DeepSeek-V4-Pro, Claude Sonnet 4.6, Qwen3.7-Max | 每轮 |

**模型切换方式：**
```bash
# 环境变量覆盖（优先级最高）
AGENT_MODEL_CONVERSATION_TUTOR=deepseek-v4-pro

# 或修改 config.ts 中的 DEFAULT_AGENT_MODELS
```

### 10.2 语音服务选型

| 服务 | Demo 版 | Prod 版 |
|---|---|---|
| **ASR** 🔴 | Deepgram Nova-3 | 阿里云实时ASR (FunASR streaming) 或 讯飞 |
| **TTS** 🔴 | Cartesia Sonic 3.5 (TTFB 40ms) | 阿里云 Fun-Realtime-TTS 或 火山豆包TTS 2.0 |
| **发音评估** 🟡 | Azure Speech | Azure Speech (中国区) 或 驰声 |

### 10.3 实时语音通信

| 阶段 | 选型 | 说明 |
|---|---|---|
| **MVP** 🟢 | WebSocket | 标准协议，Hono 原生支持，豆包 API 同方案验证可行 |
| **Prod** 🟡 | WebRTC (LiveKit 自建 / 腾讯 TRTC) | 原生双工 + AEC，解决回声问题，音频延迟 ~50ms |

### 10.4 Prod 成本分级

| 层级 | Agent | 策略 |
|---|---|---|
| **绝不省钱** 🔴 | 对话导师, ASR, TTS | 用最强，核心体验底线 |
| **适量投入** 🟡 | 教学引擎, 教学策略师, 发音评估器 | 好模型（Sonnet级），教学引擎每轮调用但需快速响应 |
| **能省则省** 🟢 | 文本评估器, 超前判断线, 安全守卫 | 小模型/免费模型/规则为主 |

### 10.5 不可妥协的核心体验底线

| 维度 | 底线 |
|---|---|
| 对话质量 | 对话导师必须用同级别最强模型 |
| ASR 准确率 | 中英混合识别 ≥ 95% |
| TTS 自然度 | 必须流式，节奏自然 |
| 首帧延迟 | < 1.5s |

### 10.6 Adapter 抽象

**统一 LLM 适配器架构：**

```
Core Agent Logic (不变)
    │
    ├─ LLMAdapter (统一实现)
    │   ├─ Anthropic API     → Claude Sonnet 4.6
    │   └─ OpenAI-compat API → GPT-5.5 / DeepSeek-V4-Pro / Qwen3.7-Max
    │
    ├─ AsrProvider   → Deepgram Nova-3 (MVP)
    ├─ TtsProvider   → Cartesia Sonic 3.5 (MVP)
    └─ PronunciationProvider → Azure Speech (MVP)
```

**配置驱动模型分配：**
- `config.ts` 定义模型注册表 (`AVAILABLE_MODELS`)
- `DEFAULT_AGENT_MODELS` 定义默认分配
- 环境变量 `AGENT_MODEL_xxx` 可热切换（优先级最高）
- `ProviderFactory` 统一管理所有 Provider 实例

---

## 11. 最新模型版本参考（2026年6月）

### LLM

| 厂商 | 最新模型 | 发布时间 | 关键特性 |
|---|---|---|---|
| Anthropic | **Claude Opus 4.8** | 2026-05 | 最新旗舰，编码+推理+知识工作 |
| OpenAI | **GPT-5.5 Instant** | 2026-05 | 幻觉减少52.5%，ChatGPT 默认模型 |
| OpenAI | **GPT-5.5 Thinking/Pro** | 2026-04 | 最强推理，最高成本 |
| DeepSeek | **DeepSeek-V4-Pro** | 2026-04 | 1.6T MoE，1M上下文，MIT开源 |
| DeepSeek | **DeepSeek-V4-Flash** | 2026-04 | 284B，$0.14/M tokens |
| 阿里 Qwen | **Qwen3.7-Max** | 2026-05 | 国产综合第一，编程超 Claude Opus 4.6 |
| 阿里 Qwen | **Qwen3.7-Plus** | 2026-06 | 多模态Agent，屏幕操控79.0超 GPT-5.4 |
| 智谱 GLM | **GLM-5.1** | 2026 | SWE-bench Pro 全球第一，长程Agent |
| 智谱 GLM | **GLM-4.7-Flash** | 2026-01 | 30B，免费 |
| 月之暗面 | **Kimi K2.6** | 2026-04 | Agent集群300子Agent，开源 |
| Google | **Gemini 3.5 Flash** | 2026-05 | I/O 2026 发布，约4x更快 |

### TTS

| 厂商 | 最新模型 | 全球排名 | 关键特性 |
|---|---|---|---|
| **Cartesia** | Sonic 3.5 | ELO 1203 | TTFB 40ms 全球最快 |
| **阿里云** | Fun-Realtime-TTS | ELO 1193 (全球#5) | 国产唯一进前十 |
| **火山引擎** | 豆包TTS 2.0 | - | 语义理解+情感演绎，教育场景公式朗读 |
| MiniMax | Speech 2.8 | ELO 1167 | 原生语气词，10秒音色克隆 |
| ElevenLabs | Eleven v3 | ELO 1179 | 内容创作首选 |

### ASR

| 厂商 | 准确率 (AISHELL-1 CER) | 方言 | 关键特性 |
|---|---|---|---|
| 阿里云 FunASR | 2.5% (云最佳) | 20+ | 开源可自建，流式<500ms |
| 科大讯飞 | 2.8% | 100+ | 教育/医疗行业深耕，方言最强 |

---

## 12. 后续待确认事项

**已确认（v3.0）：**
- [x] 数据库表结构设计（Section 8 记忆与存储体系）
- [x] 通信层选型：WebSocket (MVP) → WebRTC (Prod)（Section 2.2）
- [x] 教学引擎架构：策略决策 (LLM) → Prompt组装 (函数) → 对话生成 (LLM)（Section 3.2）
- [x] 超前判断线设计：并行分析 + 超时放弃 + 不影响主线（Section 3.1, 3.2）
- [x] 教学策略落库：teaching_decisions 表持久化策略 JSON（Section 8.6, 9.3）
- [x] 四种 MVP 教学策略：回答问题 / 主动纠错 / 表达升级 / 追问引导（Section 9.3）
- [x] 多 Agent vs 单 LLM 决策分析（Section 3.4）

**待确认：**
- [ ] 具体场景内容设计（2-3 生活 + 2-3 备考，细节定义）
- [ ] CEFR 级别与教学内容的对应关系
- [ ] Prod 版 ASR/TTS 供应商最终选型（需实测对比延迟和准确率）
- [ ] 用户认证方案（Demo: 简单 OAuth / Prod: 完整方案）
- [ ] 是否接入 LangSmith 或 Open-Smith 做 Agent 可观测性
- [ ] 课程内容制作（2-3 条完整课程路径，含阶段解锁条件）
- [ ] 词汇掌握状态迁移规则（learning → familiar → mastered 的阈值定义）
- [ ] 超前判断线触发参数实测（每 1-2 句 / 4s 阈值是否合理）
- [ ] 教学引擎 Prompt 模板定稿（各策略对应的 prompt 拼接规则）
- [ ] 超前判断线 4s 超时参数实测验证

---

> **下一步：** 可以进入 `/devflow:breakdown` 将这些架构决策分解为具体的开发任务清单。

---

## 修订记录

| 版本号 | 修订日期 | 作者 | 修订内容 |
|---|---|---|---|
| 1.0 | 2026-06-05 | yuxi.chen | 初始版本：完整技术架构设计，含产品定义、技术栈、Agent 编排、状态数据流、实时性延迟、会话生命周期、场景教学议程、Model Routing |
| 1.1 | 2026-06-05 | yuxi.chen | Turn Analyzer 新增 CODE_SWITCH 判定类型，支持中英混合输入检测和母语插入教学策略 |
| 1.2 | 2026-06-05 | yuxi.chen | Turn Analyzer 重构为两层架构：实时增量信号追踪层（规则，<5ms）+ final transcript 语义分析层（LLM，300-500ms）。延迟策略从 4 项扩展为 5 项 |
| 1.3 | 2026-06-05 | yuxi.chen | 新增第 8 章「核心功能实现逻辑」，展开 CF-001~CF-005 的完整实现流程、步骤详解、设计约束。章节号整体后移 |
| 1.4 | 2026-06-05 | yuxi.chen | **架构升级：方案 B 并行评估** — 发音/语言评估器改为与话轮分析器 S2 并行运行，对话导师统一接收 verdict + 评估结果实现同轮纠错。话轮分析器判定从五类简化为四类（去掉 CORRECT），纠错决策权移至对话导师 |
| 2.0 | 2026-06-05 | yuxi.chen | **架构升级 v2.0：移除话轮分析器 S2 + 三阶段停顿 + 决策矩阵** — 移除话轮分析器 S2 LLM（对话导师直接读 transcript+评估结果）；新增停顿监测（VAD三层：短/小段/大段停顿）；新增 Agent 打断决策（规则引擎，小段停顿期间触发）；评估器并行降为两个（文本+发音）；引入决策矩阵（停顿阶段 × 问题等级）；正常轮次延迟从 ~800-1100ms 降至 ~600-800ms；CODE_SWITCH 检测从 Turn Analyzer 移至 Agent 打断决策规则层 |
| 2.1 | 2026-06-05 | yuxi.chen | **新增第 8 章「记忆与存储体系」+ 第 3.4 节架构决策分析** — 三层记忆模型（短期/中期/长期）；Learner Profile 数据模型（词汇/语法/发音 JSONB 维度）；课程体系（Course → Stage → Scenario → Session 四层）；Learning Record 学习轨迹；数据流转全景（会话初始化/会话中/会话结束/下次会话）；数据库表总览；多 Agent vs 单 LLM 架构决策分析。章节号 8-11 重编号为 9-12 |
| 3.0 | 2026-06-06 | yuxi.chen | **架构升级 v3.0：超前判断线 + 教学引擎 + WebSocket 通信** — 移除三阶段停顿监测，新增超前判断线（并行分析，每1-2句/4s触发，4s超时放弃，仅大问题打断）；新增教学引擎（LLM策略决策→Prompt组装→对话导师生成三段式）；4种MVP教学策略（回答问题/主动纠错/表达升级/追问引导）；策略JSON落库teaching_decisions表；通信层确定WebSocket(MVP)→WebRTC(Prod)；双线架构（超前判断线+主线）确保超前判断不影响主线推进；Model Routing表更新新增教学引擎、超前判断线 |
