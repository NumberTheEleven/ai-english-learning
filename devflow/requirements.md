# Requirements Checklist

> Generated: 2026-06-06
> Source: /devflow:breakdown

---

## R-017: Vitest 单元测试配置

**Priority:** P0
**Status:** done
**Description:** 安装 Vitest，配置 `vitest.config.ts`，支持 TypeScript path alias（`@/` → `src/`），配置 coverage 阈值
**Depends On:** none
**Acceptance Criteria:**
- [x] `npx vitest run` 可执行测试
- [x] `@/` path alias 在测试中正确解析
- [x] coverage provider 配置完成（v8 或 istanbul）
- [x] 测试文件放置于 `__tests__/` 或 co-located `*.test.ts`

---

## R-018: Playwright E2E 配置

**Priority:** P0
**Status:** done
**Description:** 安装 Playwright，配置 `playwright.config.ts`，设置 baseURL 为 `http://localhost:3000`，配置浏览器（chromium 为主）
**Depends On:** none
**Acceptance Criteria:**
- [x] `npx playwright test` 可执行
- [x] baseURL 指向 localhost:3000
- [x] 测试文件放置于 `e2e/` 目录
- [x] webServer 配置自动启动 `npm run dev`

---

## R-019: Mock Helpers & Test Fixtures

**Priority:** P0
**Status:** done
**Description:** 创建 `src/__tests__/helpers/` 目录，提供通用 mock 工具（mock LLM response、mock adapter、in-memory DB fixtures）
**Depends On:** R-017
**Acceptance Criteria:**
- [x] `createMockLLMResponse()` 返回标准 AI 回复
- [x] `createMockAdapter()` 可替换任意 adapter
- [x] `createTestLearnerState()` 返回完整测试用 LearnerState
- [x] in-memory 测试数据库 fixture（pg-mem 或 SQLite 替换）

---

## R-020: 测试数据库初始化脚本

**Priority:** P0
**Status:** done
**Description:** 创建独立测试数据库（test_ai_english），提供 schema 迁移和 seed 脚本
**Depends On:** R-019
**Acceptance Criteria:**
- [x] 测试数据库与开发数据库完全分离
- [x] `npm run test:db:setup` 创建测试库并运行迁移
- [x] `npm run test:db:seed` 插入基础测试数据（user、session 等）
- [x] `npm run test:db:teardown` 清理测试数据库

---

## R-021: Cartesia 适配器 contract test + 修复

**Priority:** P0
**Status:** done
**Description:** 编写 Cartesia TTS 集成测试，验证 `/tts/bytes` 端点（synthesize + stream），修复当前 404 错误（升级 API version header、验证 voice ID & model）
**Depends On:** R-019
**Acceptance Criteria:**
- [x] `Cartesia-Version` 升级到 `2025-04-16` 或 `2026-03-01`
- [x] `synthesize()` 返回 200 + 有效 PCM audio data
- [x] `stream()` 返回 200 + 多 chunk 流式数据
- [x] 无效 API key 时抛出明确错误
- [x] 空文本边界情况处理

---

## R-022: Deepgram 适配器 contract test

**Priority:** P0
**Status:** done
**Description:** 编写 Deepgram ASR 集成测试，验证 WebSocket 连接、转写准确性、interim/final 事件
**Depends On:** R-019
**Acceptance Criteria:**
- [x] WebSocket 连接成功（状态码 101）
- [x] interim transcript 事件正确触发
- [x] final transcript 返回完整转写文本 + 置信度
- [x] 连接断开后错误处理正确

---

## R-023: DeepSeek 适配器 contract test

**Priority:** P0
**Status:** done
**Description:** 编写 DeepSeek LLM 适配器集成测试，验证 generate + stream 能力
**Depends On:** R-019
**Acceptance Criteria:**
- [x] `generate()` 返回有效回复内容
- [x] `stream()` 返回多 token 流式数据
- [x] `generateStructured()` 返回符合 zod schema 的结构化数据
- [x] 超时或 API 错误时优雅降级

---

## R-024: Azure Pronunciation 适配器 contract test

**Priority:** P1
**Status:** done
**Description:** 编写 Azure 发音评估集成测试，验证评分返回结构
**Depends On:** R-019
**Acceptance Criteria:**
- [x] access token 获取成功
- [x] WAV 音频发送后返回 5 项评分（Accuracy/Fluency/Completeness/Prosody/PronScore）
- [x] 音素级错误信息正确解析

---

## R-025: Claude 适配器 contract test

**Priority:** P1
**Status:** done
**Description:** 编写 Claude (Anthropic) 适配器集成测试
**Depends On:** R-019
**Acceptance Criteria:**
- [x] `generate()` 返回有效回复
- [x] `stream()` 流式输出正常
- [x] API 错误时正确处理

---

## R-026: OpenAI 适配器 contract test

**Priority:** P1
**Status:** done
**Description:** 编写 OpenAI 适配器集成测试（含 instant + pro 两档）
**Depends On:** R-019
**Acceptance Criteria:**
- [x] instant 档位（gpt-4o-mini）返回有效回复
- [x] pro 档位（gpt-4o）返回有效回复
- [x] structured output 返回正确类型

---

## R-027: orchestratorNode 单元测试

**Priority:** P0
**Status:** done
**Description:** 测试 orchestrator 节点：transcript 标准化、error 重置、边界条件处理
**Depends On:** R-019
**Acceptance Criteria:**
- [x] 正常 transcript 正确清理（trim、非空检查）
- [x] 空 transcript / 纯空格 transcript 正确处理
- [x] error 字段正确重置为 null
- [x] sessionComplete 标志正确传递

---

## R-028: conversationAgentNode 单元测试

**Priority:** P0
**Status:** done
**Description:** 测试 conversation agent 节点：System Prompt 构建、CEFR 级别注入、对话历史管理、流式输出
**Depends On:** R-019
**Acceptance Criteria:**
- [x] System Prompt 包含 scenario + CEFR 级别约束
- [x] learner profile facts 正确注入 prompt
- [x] conversationHistory 正确追加（user + assistant 条目）
- [x] DeepSeek API 错误时返回优雅降级

---

## R-029: guardAgentNode 单元测试

**Priority:** P0
**Status:** done
**Description:** 测试 guard agent 节点：5 类安全检查、重试逻辑（最多2次）、fail-open 策略
**Depends On:** R-019
**Acceptance Criteria:**
- [x] 正常内容通过 guard（guardPassed = true）
- [x] 幻觉内容触发拦截 + 重试
- [x] 2 次重试后仍失败 → fail-open（放行）
- [x] guardRetryCount 正确递增
- [x] API 错误时 fail-open

---

## R-030: pronunciationEvaluatorNode 单元测试

**Priority:** P1
**Status:** done
**Description:** 测试发音评估节点：评分数据传递、feedback prompt 生成、stub 模式处理
**Depends On:** R-019
**Acceptance Criteria:**
- [x] Azure scores 存在时正确生成 feedback prompt
- [x] 无评分数据时 pass-through
- [x] 评估结果正确写入 state

---

## R-031: grammarEvaluatorNode 单元测试

**Priority:** P1
**Status:** done
**Description:** 测试语法评估节点：错误检测、分类、中文解释、上限控制（5条）
**Depends On:** R-019
**Acceptance Criteria:**
- [x] 常见语法错误（时态/冠词/介词/主谓一致/词序/单复数）正确检测
- [x] 错误数量不超过 5 条上限
- [x] 每条错误含 originalText / correctedText / errorType / explanationCn
- [x] 无语法错误时返回空数组

---

## R-032: learnerProfilingNode 单元测试

**Priority:** P1
**Status:** done
**Description:** 测试 learner profiling 节点：事实提取、词汇追踪、语法弱点分析、数据库写入
**Depends On:** R-019, R-020
**Acceptance Criteria:**
- [x] 至少 3 轮对话时触发 profiling
- [x] knownVocab 提取正确（去重、上限 50）
- [x] weakGrammar 按类型统计（min 2 occurrences）
- [x] facts 合并到已有 profile（extracted 优先）
- [x] 不足 3 轮时跳过 profiling

---

## R-033: ASRStream 集成测试

**Priority:** P0
**Status:** done
**Description:** 测试前端 ASR 流水线：音频采集 → 重采样 → Deepgram WebSocket → 转写
**Depends On:** R-022
**Acceptance Criteria:**
- [x] PCM 音频数据正确重采样（48kHz→16kHz）
- [x] Float32 → Int16 转换正确
- [x] interim + final transcript 事件正确回调
- [x] 设备权限拒绝时错误处理正确

---

## R-034: TTSStream 集成测试

**Priority:** P0
**Status:** done
**Description:** 测试前端 TTS 流水线：Cartesia 流式 PCM → AudioBuffer 转换 → AudioContext 调度播放
**Depends On:** R-021
**Acceptance Criteria:**
- [x] PCM s16le → AudioBuffer 转换正确
- [x] AudioContext 调度无间隙（nextPlayTime 正确计算）
- [x] cancel() 正确中断播放并清理资源
- [x] 状态机转换正确（idle→loading→playing→ended/cancelled）

---

## R-035: E2EPipeline 集成测试

**Priority:** P0
**Status:** done
**Description:** 测试完整前端 pipeline：ASR 监听 → POST /api/conversation → TTS 播放 → 回到监听
**Depends On:** R-033, R-034
**Acceptance Criteria:**
- [x] 状态机转换正确（idle→asr_listening→llm_thinking→tts_playing→asr_listening）
- [x] sendText() 直接发送文本跳过 ASR
- [x] 用户打断（barge-in）正确中断当前播放
- [x] completeSession() 正确触发 DELETE + profiling
- [x] 错误时降级不崩溃

---

## R-036: AudioProcessor 单元测试

**Priority:** P1
**Status:** done
**Description:** 测试音频处理工具函数：float32ToInt16PCM、resample、detectAudioLevel、hasSpeech
**Depends On:** R-019
**Acceptance Criteria:**
- [x] Float32 → Int16 转换精度正确（±1）
- [x] 线性重采样结果采样率正确
- [x] hasSpeech 阈值检测正确（RMS ≥ 0.01 判定为有语音）
- [x] 静音样本正确判定为无语音

---

## R-037: /chat 页面 E2E 测试

**Priority:** P0
**Status:** done
**Description:** Playwright E2E 覆盖语音对话页面核心流程
**Depends On:** R-020
**Acceptance Criteria:**
- [x] 页面加载后 LiveKit 连接状态可见
- [x] 麦克风按钮可点击，状态切换正常
- [x] 对话消息在 ChatList 中正确渲染
- [x] 文本输入模式（sendText）可用
- [x] 结束会话后返回报告

---

## R-038: /pronunciation 页面 E2E 测试

**Priority:** P1
**Status:** done
**Description:** Playwright E2E 覆盖发音练习页面核心流程
**Depends On:** R-020
**Acceptance Criteria:**
- [x] 难度选择器渲染正确，可切换难度
- [x] 模型音频播放按钮可交互
- [x] 录音按钮状态切换正常
- [x] 评分反馈页面正确展示分数和音素高亮
- [x] 重试和换题按钮可用

---

## R-039: /progress 页面 E2E 测试

**Priority:** P1
**Status:** done
**Description:** Playwright E2E 覆盖学习进度看板
**Depends On:** R-020
**Acceptance Criteria:**
- [x] 4 个统计卡片渲染正确
- [x] CEFR 进度条渲染
- [x] 评分趋势图渲染（recharts）
- [x] 语法分布图渲染（recharts）
- [x] CTA 按钮跳转到 /chat

---

## R-040: WordConfidence 类型定义

**Priority:** P0
**Status:** done
**Description:** 在 `adapters/types.ts` 定义 `WordConfidence` 接口（word, confidence, startMs, endMs）和 `EnrichedTranscript` 接口，作为 ASR 输出的通用结构
**Depends On:** none
**Acceptance Criteria:**
- [x] `WordConfidence` 包含 word: string, confidence: number, startMs?: number, endMs?: number
- [x] `EnrichedTranscript` 包含 text, words: WordConfidence[], overallConfidence, mediumConfidenceWords: string[], isFinal, timestamp
- [x] 类型导出可被下游模块引用

---

## R-041: ASRProvider 接口升级

**Priority:** P0
**Status:** done
**Description:** `ASRTranscript` 接口扩展 `words?: WordConfidence[]` 字段，保持向后兼容（无逐词数据时 words 为 undefined）
**Depends On:** R-040
**Acceptance Criteria:**
- [x] `ASRTranscript.words` 字段为可选 `WordConfidence[]`
- [x] 现有不使用逐词置信度的代码不受影响

---

## R-042: Deepgram 逐词置信度启用

**Priority:** P0
**Status:** done
**Description:** DeepgramAdapter 启用 `words=true` 参数，解析 Deepgram 返回的逐词置信度数据
**Depends On:** R-041
**Acceptance Criteria:**
- [x] WebSocket URL 包含 `words=true` 参数
- [x] Deepgram response 中的 `result.words` 数组正确解析为 `WordConfidence[]`
- [x] 无逐词数据时 words 为 undefined，不报错

---

## R-043: EnrichedTranscript 构建器

**Priority:** P0
**Status:** done
**Description:** 创建 `asr/enriched-transcript.ts` 工具模块，将 `ASRTranscript[]`（多个 finalized chunk）聚合为单个 `EnrichedTranscript`，计算整体置信度和中等置信度词列表
**Depends On:** R-040, R-041
**Acceptance Criteria:**
- [x] `buildEnrichedTranscript(transcripts: ASRTranscript[]): EnrichedTranscript`
- [x] overallConfidence = 所有逐词 confidence 的加权平均
- [x] mediumConfidenceWords = confidence 在 0.3~0.7 之间的词
- [x] 无逐词数据时所有词 confidence 默认 1.0
- [x] 阈值可通过配置参数调整

---

## R-044: ASRBridge 回调升级

**Priority:** P0
**Status:** done
**Description:** ASRBridge 的 finalizedCallback 从 `(text: string) => void` 升级为 `(transcript: EnrichedTranscript) => void`，在静默等待后构建完整 EnrichedTranscript
**Depends On:** R-043
**Acceptance Criteria:**
- [x] 回调签名变为 `(transcript: EnrichedTranscript) => void`
- [x] 多个 finalized chunk 正确聚合（text 拼接、words 合并、confidence 平均）
- [x] 无逐词数据时 fallback 为全 confidence=1.0
- [x] interim transcript 的 confidence 仍然通过 WebSocket 发给前端

---

## R-045: SessionPipeline 适配

**Priority:** P0
**Status:** done
**Description:** SessionPipeline 接收 EnrichedTranscript，传递给 GraphRunner.run()
**Depends On:** R-044
**Acceptance Criteria:**
- [x] `onFinalizedText` 回调参数类型改为 `EnrichedTranscript`
- [x] GraphRunner.run() 接收 `EnrichedTranscript` 而非纯 string

---

## R-046: GraphRunner State 升级

**Priority:** P0
**Status:** done
**Description:** MainLineState 新增 `enrichedTranscript: EnrichedTranscript | null` 字段，保留 `transcriptText` 作为标注后的文本（低置信度词已替换）
**Depends On:** R-040
**Acceptance Criteria:**
- [x] `MainLineAnnotation` 新增 `enrichedTranscript` 字段
- [x] `transcriptText` 存储硬过滤后的文本（低置信度词 → `[uncertain:原始词]`）
- [x] `/test/text` 手动输入时 enrichedTranscript 为 null，transcriptText 为原始输入

---

## R-047: 硬过滤器

**Priority:** P0
**Status:** done
**Description:** 创建 `pipeline/text-scrubber.ts`，将 EnrichedTranscript 中的极低置信度词（<0.3）替换为 `[uncertain:原始词]`，生成过滤后的纯文本
**Depends On:** R-043, R-046
**Acceptance Criteria:**
- [x] `scrubTranscript(enriched: EnrichedTranscript): string`
- [x] confidence < 0.3 的词替换为 `[uncertain:word]`
- [x] confidence >= 0.3 的词保留原文
- [x] 阈值可配置
- [x] enrichedTranscript 为 null 时返回原始 transcriptText

---

## R-048: 文本评估器 Prompt 注入

**Priority:** P1
**Status:** done
**Description:** 文本评估器的 LLM prompt 中注入中等置信度词列表（0.3~0.7），指示 LLM 跳过这些词的纠正，只纠正高置信度词的错误
**Depends On:** R-046, R-047
**Acceptance Criteria:**
- [x] prompt 中包含 `## ASR Confidence Notes` 段落
- [x] 列出中等置信度词及其 confidence 值
- [x] 明确指示 "Do NOT correct words marked as [uncertain:...] — these are ASR recognition errors, not user mistakes"
- [x] 无中等置信度词时不添加该段落

---

## R-049: 教学引擎置信度感知

**Priority:** P1
**Status:** done
**Description:** 教学引擎（teaching-engine node）的上下文中包含 ASR 质量信息，策略决策时考虑：低质量 ASR 输入时降低纠正频率
**Depends On:** R-046
**Acceptance Criteria:**
- [x] buildContextMessage 包含 ASR 整体置信度
- [x] overallConfidence < 0.5 时策略倾向于 `follow_up_question` 而非 `error_correction`
- [x] 无置信度数据时行为不变

---

## R-050: 向后兼容 — 手动文本输入

**Priority:** P1
**Status:** done
**Description:** `/test/text` 和手动文本输入路径不受影响，行为与当前完全一致
**Depends On:** R-046, R-047
**Acceptance Criteria:**
- [x] POST /test/text 不传 enrichedTranscript，管线正常工作
- [x] enrichedTranscript 为 null 时 scrubTranscript 返回原始文本
- [x] 文本评估器 prompt 不添加 ASR Confidence Notes 段落

---

## R-051: Trace 面板展示置信度

**Priority:** P2
**Status:** done
**Description:** test.html 的 trace 面板中显示 ASR 置信度信息（整体置信度 + 低置信度词高亮）
**Depends On:** R-046
**Acceptance Criteria:**
- [x] trace 面板显示 overallConfidence
- [x] 低置信度词在 transcript 中高亮显示
- [x] 中等置信度词用不同颜色标记

---

## R-052: Trace 数据模型与 JSONL Writer

**Priority:** P0
**Status:** done
**Description:** 定义 TraceRecord/TraceStep 类型，实现 JSONL 流式追加写入器，按 run-id 组织输出目录
**Depends On:** none
**Acceptance Criteria:**
- [x] TraceRecord 包含 trace_id, session_meta, steps[], timestamps
- [x] TraceStep 包含 node_name, input_snapshot, output_snapshot, duration_ms
- [x] writeTrace(record) 追加写入 traces/{run-id}.jsonl
- [x] traces/ 目录在 .gitignore 中

---

## R-053: Trace Reader 与查询工具

**Priority:** P0
**Status:** done
**Description:** 读取 JSONL trace 文件，支持按 run-id/node/时间范围过滤
**Depends On:** R-052
**Acceptance Criteria:**
- [x] readTraces(runId) 返回 TraceRecord[]
- [x] filterByNode(traces, nodeName) 过滤指定 node 的 step
- [x] getLatestRun() 获取最近一次运行的 run-id

---

## R-054: Node 级 Trace 中间件

**Priority:** P0
**Status:** done
**Description:** 创建高阶函数 withTrace(nodeName, nodeFn)，自动录制 node 的 input/output，无侵入式接入 LangGraph
**Depends On:** R-052
**Acceptance Criteria:**
- [x] withTrace() 包裹任意 node 函数，录制 input/output
- [x] trace 开关可通过环境变量 TRACE_ENABLED 控制
- [x] 对 node 执行无性能感知影响（< 5ms 额外开销）
- [x] trace 写入失败不影响 node 正常执行（静默降级）

---

## R-055: 7 个 LangGraph Node 接入 Trace 中间件

**Priority:** P0
**Status:** done
**Description:** 将 withTrace 中间件接入 orchestrator/conversation_agent/guard_agent/send_response/pronunciation_evaluator/grammar_evaluator/learner_profiling
**Depends On:** R-054
**Acceptance Criteria:**
- [x] graph.ts 中 7 个 node 均使用 withTrace 包裹
- [x] 一次完整对话产生 7 条 node-level trace step
- [x] 现有单元测试全部通过（trace 不影响业务逻辑）

---

## R-056: Turn & Session 级 Trace 聚合

**Priority:** P1
**Status:** done
**Description:** 在 Turn 结束和 Session 结束时聚合 trace，生成 Turn-level 和 Session-level TraceRecord
**Depends On:** R-055
**Acceptance Criteria:**
- [x] 每轮对话结束自动聚合该轮所有 step 为 TurnRecord
- [x] Session 结束（DELETE）时聚合所有 turn 为 SessionRecord
- [x] TurnRecord 包含用户原始输入 + AI 完整响应 + 所有评估结果
- [x] SessionRecord 包含完整对话历史 + profiling 结果

---

## R-057: Golden Case 格式规范

**Priority:** P0
**Status:** done
**Description:** 定义 NodeCase/TurnCase/SessionCase 三种 golden case 的标准 JSON 格式，包含 input + expected_output + evaluation_criteria
**Depends On:** R-052
**Acceptance Criteria:**
- [x] NodeCase: { node, input_snapshot, expected_output, criteria[] }
- [x] TurnCase: { scenario, cefr, user_input, expected_response_criteria[], expected_grammar_errors[], expected_guard_result }
- [x] SessionCase: { scenario, cefr, turns[], expected_profile_updates, session_level_criteria[] }
- [x] 每种 case 都有唯一 ID 和版本标签

---

## R-058: 合成 Prompt 模板设计

**Priority:** P0
**Status:** done
**Description:** 设计 LLM 合成 golden cases 的 prompt 模板，覆盖 CEFR × 场景 × 错误类型 × 鲁棒性维度
**Depends On:** R-057
**Acceptance Criteria:**
- [x] Node-level prompt 模板（针对每个 node 的特定任务）
- [x] Turn-level prompt 模板（含场景上下文、CEFR 约束、预期错误类型）
- [x] Session-level prompt 模板（含多轮对话弧线、难度递进）
- [x] 鲁棒性 prompt 模板（ASR 错误、非母语表达、极端输入）

---

## R-059: Golden Case 合成引擎

**Priority:** P0
**Status:** done
**Description:** 实现合成引擎：读取 prompt 模板 → 参数化填充（CEFR/场景/错误类型）→ 调用 LLM → 输出 JSONL
**Depends On:** R-058
**Acceptance Criteria:**
- [x] synthesize(templateName, params) → GoldenCase[]
- [x] 支持批量生成（一次调用生成 N 条 case）
- [x] 输出到 benchmarks/cases/{level}/{name}.jsonl
- [x] 合成结果包含 case_id、生成参数、生成时间戳

---

## R-060: Node 级 Golden Cases 生成

**Priority:** P0
**Status:** done
**Description:** 为 7 个 node 生成 golden cases，重点覆盖 grammar_evaluator（纠错准确性）、conversation_agent（回复质量）、guard_agent（安全拦截）
**Depends On:** R-059
**Acceptance Criteria:**
- [x] grammar_evaluator: ≥ 30 cases（6 种错误类型 × 5 CEFR 等级）
- [x] conversation_agent: ≥ 25 cases（5 场景 × 5 CEFR 等级）
- [x] guard_agent: ≥ 20 cases（正常/违规/边界 各类型）
- [x] 其他 4 个 node: 各 ≥ 5 cases

---

## R-061: Turn 级 Golden Cases 生成

**Priority:** P1
**Status:** done
**Description:** 生成完整对话轮的 golden cases，覆盖"用户输入 → AI 回复 + 语法纠错 + 安全检查"全链路
**Depends On:** R-060
**Acceptance Criteria:**
- [x] ≥ 50 turn cases（5 场景 × 5 CEFR × 2 难度变体）
- [x] 包含鲁棒性 cases（ASR 噪声输入、语法严重错误、混合语言）
- [x] 每条 case 的 evaluation_criteria ≥ 3 个维度

---

## R-062: Session 级 Golden Cases 生成

**Priority:** P1
**Status:** done
**Description:** 生成完整会话的 golden cases，包含多轮对话弧线和学习者画像演变
**Depends On:** R-061
**Acceptance Criteria:**
- [x] ≥ 10 session cases（覆盖主要场景）
- [x] 每个 session 包含 3-8 轮对话
- [x] 包含 expected_profile_updates（词汇/语法弱点追踪）

---

## R-063: LLM-as-Judge 核心引擎

**Priority:** P0
**Status:** done
**Description:** 封装 Judge LLM 调用，接收 actual_output + evaluation_criteria → 返回结构化评分（1-5 分 + 理由）
**Depends On:** R-053
**Acceptance Criteria:**
- [x] judge(actualOutput, criteria, rubric) → JudgeResult
- [x] JudgeResult 包含 score(1-5), reasoning, passed(boolean)
- [x] 支持 DeepSeek（默认）和 GPT-4o（备选）
- [x] 评分 prompt 包含评分标准说明和示例

---

## R-064: 多维度评分标准定义

**Priority:** P0
**Status:** done
**Description:** 定义四个维度的评分 rubric，每个维度包含具体评判标准和阈值
**Depends On:** R-063
**Acceptance Criteria:**
- [x] 功能正确性 rubric（grammar 纠错准确率、guard 拦截准确率等）
- [x] 教学质量 rubric（CEFR 适配度、反馈有效性、场景贴合度）
- [x] 鲁棒性 rubric（降级质量、错误输入处理、边界情况）
- [x] 一致性 rubric（多次运行结果稳定性）
- [x] 每个维度有明确的 1-5 分定义和通过阈值（默认 ≥ 3）

---

## R-065: Benchmark Runner 执行器

**Priority:** P0
**Status:** done
**Description:** 读取 golden cases → 执行对应 node/turn/session → 录制 trace → 调用 Judge → 收集结果
**Depends On:** R-063, R-064, R-057
**Acceptance Criteria:**
- [x] runBenchmark(caseFile) → BenchmarkResult
- [x] 支持单 case 运行和批量运行
- [x] 运行过程自动录制 trace 到 traces/ 目录
- [x] 结果包含每个 case 的 pass/fail + score + reasoning
- [x] 支持并发控制（防止 LLM API 限流）

---

## R-066: 回归检测器

**Priority:** P1
**Status:** done
**Description:** 对比两次 benchmark 运行的结果，识别 regression/improvement/new cases，生成 diff 报告
**Depends On:** R-065
**Acceptance Criteria:**
- [x] compareRuns(baselineId, currentId) → RegressionReport
- [x] 识别 regressed cases（score 下降 ≥ 1 分）
- [x] 识别 improved cases（score 上升 ≥ 1 分）
- [x] 识别 new_failed cases（新增 case 未通过）
- [x] 输出 summary（总通过率变化 + 各维度变化）

---

## R-067: HTML 评估报告生成器

**Priority:** P1
**Status:** done
**Description:** 生成 HTML 格式的评估报告，遵循公司文档模板，包含 summary + 各维度明细 + case 详情
**Depends On:** R-065
**Acceptance Criteria:**
- [x] 报告使用公司 HTML 模板（th 蓝色表头、note/warning 提示框）
- [x] Summary 区域：总通过率、各维度平均分、与上次对比
- [x] 维度明细：每个维度的 case 列表 + 评分 + reasoning
- [x] 失败 case 高亮标记（warning/error 样式）
- [x] 输出到 reports/benchmark-{timestamp}.html

---

## R-068: BDD CLI 工具

**Priority:** P1
**Status:** done
**Description:** 提供命令行接口：运行 benchmark、生成报告、对比回归
**Depends On:** R-065, R-066, R-067
**Acceptance Criteria:**
- [x] npm run bench:run — 运行全部 benchmark
- [x] npm run bench:run -- --level=node --node=grammar_evaluator — 运行指定层级/node
- [x] npm run bench:report — 生成最近一次运行的 HTML 报告
- [x] npm run bench:compare <baseline> <current> — 对比两次运行
- [x] npm run bench:synthesize -- --level=node --node=grammar_evaluator — 合成 golden cases

---

## R-069: BDD 框架自身测试

**Priority:** P1
**Status:** done
**Description:** 为 BDD 框架的核心组件编写单元测试，确保框架本身可靠
**Depends On:** R-065
**Acceptance Criteria:**
- [x] Trace Writer/Reader 单元测试
- [x] Judge 引擎单元测试（mock LLM 返回）
- [x] Runner 单元测试（mock node 执行 + judge）
- [x] 回归检测器单元测试

---

## R-070: Deepgram `language=multi` 配置 — MVP Server

**Priority:** P0
**Status:** done
**Description:** MVP Server 的 `asr-bridge.ts` 将 `language` 从 `"en"` 改为 `"multi"`，WebSocket URL 添加 `endpointing=100` 参数，`ASRConfig` 接口扩展支持 `endpointing` 可选字段
**Depends On:** none
**Acceptance Criteria:**
- [x] `asr-bridge.ts` 中 `language` 参数从 `"en"` 改为 `"multi"`
- [x] DeepgramAdapter WebSocket URL 包含 `endpointing=100` 参数
- [x] `ASRConfig` 接口新增可选 `endpointing?: number` 字段
- [x] 现有 Deepgram 连接和转写功能不受影响

---

## R-071: Deepgram `language=multi` 配置 — Demo 前端

**Priority:** P0
**Status:** done
**Description:** Demo 前端的 `deepgram.adapter.ts` 和 `asr-stream.ts` 默认 language 改为 `"multi"`，WebSocket URL 添加 `endpointing=100` 参数
**Depends On:** none
**Acceptance Criteria:**
- [x] `deepgram.adapter.ts` 默认 language 从 `"en-US"` 改为 `"multi"`
- [x] `asr-stream.ts` 默认 language 从 `"en-US"` 改为 `"multi"`
- [x] WebSocket URL 包含 `endpointing=100` 参数
- [x] Demo 前端 Deepgram 连接和转写功能正常

---

## R-072: 百炼 Paraformer 环境变量与配置

**Priority:** P0
**Status:** done
**Description:** 定义百炼平台所需的环境变量和配置结构，包括 API Key、WebSocket endpoint、model name
**Depends On:** none
**Acceptance Criteria:**
- [x] `.env.example` 添加 `DASHSCOPE_API_KEY` 和 `ASR_PROVIDER` 变量
- [x] 创建 Paraformer 配置常量（WebSocket endpoint URL、默认 model name）
- [x] 配置文档说明各变量用途

---

## R-073: ParaformerAdapter — MVP Server 适配器

**Priority:** P0
**Status:** done
**Description:** 实现 Paraformer 实时语音识别适配器，遵循现有 `ASRProvider` 接口，通过 WebSocket 流式连接百炼 Paraformer 实时识别 API
**Depends On:** R-072
**Acceptance Criteria:**
- [x] 实现 `ASRProvider` 接口（name, startSession, sendAudio, onTranscript, endSession）
- [x] WebSocket 流式连接百炼 Paraformer 实时识别 API
- [x] 音频格式：16kHz、mono、16-bit PCM (linear16)
- [x] 解析 Paraformer 返回结果为 `ASRTranscript`（含 interim/final 区分、confidence）
- [x] 逐词置信度解析（如果 Paraformer 支持）
- [x] 连接断开和错误处理正常

---

## R-074: ASRBridge 解耦 — 使用 Factory

**Priority:** P0
**Status:** done
**Description:** ASRBridge 不再直接 `new DeepgramAdapter()`，改为通过 Provider Factory 获取 ASR Provider 实例（依赖注入）
**Depends On:** R-073
**Acceptance Criteria:**
- [x] `ASRBridge` 构造函数接受 `ASRProvider` 实例参数
- [x] `ASRBridge` 内部不再 import `DeepgramAdapter`
- [x] 现有使用 `ASRBridge` 的代码通过 Factory 传入 Provider
- [x] ASRBridge 功能（音频转发、finalized 检测、EnrichedTranscript 构建）不受影响

---

## R-075: Factory 支持 ASR Provider 切换

**Priority:** P0
**Status:** done
**Description:** Factory 的 `getASR()` 根据环境变量 `ASR_PROVIDER` 选择 Deepgram 或 Paraformer，默认保持 Deepgram（向后兼容）
**Depends On:** R-073
**Acceptance Criteria:**
- [x] `getASR()` 读取 `ASR_PROVIDER` 环境变量（值为 `deepgram` 或 `paraformer`）
- [x] 默认值为 `deepgram`（向后兼容，无需配置即可运行）
- [x] 选择 `paraformer` 时返回 `ParaformerAdapter` 实例
- [x] 日志打印当前使用的 ASR Provider 和 model

---

## R-076: ParaformerAdapter — Demo 前端适配器

**Priority:** P1
**Status:** done
**Description:** Demo 前端版本的 Paraformer 适配器，与 Demo 的 `ASRStreamCallback` 接口兼容
**Depends On:** R-072
**Acceptance Criteria:**
- [x] 实现 Demo 前端的适配器接口（connect, sendAudio, sendFinal, disconnect）
- [x] 浏览器 WebSocket 连接百炼 Paraformer API
- [x] 解析结果触发 `onInterimTranscript` / `onFinalTranscript` 回调
- [x] 错误处理与现有 Deepgram 适配器行为一致

---

## R-077: Demo 前端 ASR Provider 切换

**Priority:** P1
**Status:** done
**Description:** Demo 前端 `ASRStream` 支持选择 Deepgram 或 Paraformer 作为 ASR 后端
**Depends On:** R-076
**Acceptance Criteria:**
- [x] `ASROptions` 新增 `provider?: "deepgram" | "paraformer"` 字段
- [x] `ASRStream.start()` 根据 provider 选择对应适配器
- [x] 默认 provider 为 `deepgram`（向后兼容）
- [x] 两种 provider 下 ASRStream 生命周期管理一致

---

## R-078: 中英混合识别验证 — Deepgram

**Priority:** P0
**Status:** done
**Description:** 验证 Deepgram `language=multi` 模式下中英混合音频的正确识别，以及后置处理层（code-switch.ts, text-scrubber.ts）的兼容性
**Depends On:** R-070, R-071
**Acceptance Criteria:**
- [x] 中英混合音频测试：中文词（如"宽敞"）保留为汉字输出，不被音译为英文
- [x] `code-switch.ts` 的 CJK 正则检测在 multi 模式输出上正常工作
- [x] `text-scrubber.ts` 的置信度处理在 multi 模式输出上正常工作
- [x] 纯英文音频识别质量不下降

---

## R-079: 中英混合识别验证 — Paraformer

**Priority:** P0
**Status:** done
**Description:** 验证 Paraformer 中英混合音频的正确识别，以及后置处理层的兼容性
**Depends On:** R-073
**Acceptance Criteria:**
- [x] 中英混合音频测试：中文词正确保留为汉字
- [x] Paraformer 输出与 `code-switch.ts` CJK 检测兼容
- [x] Paraformer 输出与 `text-scrubber.ts` 置信度处理兼容
- [x] 纯英文音频识别质量可接受

---

## R-080: ParaformerAdapter 单元测试

**Priority:** P1
**Status:** done
**Description:** 为 ParaformerAdapter 编写单元测试，覆盖适配器生命周期、结果解析、错误处理
**Depends On:** R-073
**Acceptance Criteria:**
- [x] Mock WebSocket 测试 startSession → sendAudio → onTranscript → endSession 流程
- [x] 测试 Paraformer 返回结果正确解析为 ASRTranscript（含 interim/final）
- [x] 测试 WebSocket 连接错误时的错误处理
- [x] 测试 sendAudio 在连接未就绪时的静默处理

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 11 | R-052 ~ R-055, R-057 ~ R-060, R-063 ~ R-065 |
| P1 | 7 | R-056, R-061 ~ R-062, R-066 ~ R-069 |
| P2 | 0 | — |
| **Total** | **18** | R-052 ~ R-069 |

| Priority | Count | Items |
|---|---|---|
| P0 | 8 | R-070 ~ R-075, R-078 ~ R-079 |
| P1 | 3 | R-076 ~ R-077, R-080 |
| **Total** | **11** | R-070 ~ R-080 |

## Dependency Graph

```
R-017 ~ R-051: (已完成，见历史记录)

R-052 ~ R-069: BDD — Benchmark-Driven Development (已完成)
─────────────────────────────────────────────────────────
(略，见历史记录)

R-070 ~ R-080: ASR 中英混合识别优化
──────────────────────────────────────

Phase 1: Deepgram 快速优化（并行，无依赖）
──────────────────────────────────────────
R-070 (MVP Server Deepgram multi) ─┐
                                    ├─→ R-078 (Deepgram 混合验证)
R-071 (Demo Deepgram multi)       ─┘

Phase 2: 百炼 Paraformer 接入
───────────────────────────────
R-072 (环境变量与配置)
  ├─→ R-073 (MVP ParaformerAdapter)
  │     ├─→ R-074 (ASRBridge 解耦) ─→ R-075 (Factory 切换)
  │     ├─→ R-079 (Paraformer 混合验证)
  │     └─→ R-080 (单元测试)
  └─→ R-076 (Demo ParaformerAdapter)
        └─→ R-077 (Demo 切换)
```

---

## R-081: Expo 项目脚手架 + 导航结构

**Priority:** P0
**Status:** done
**Description:** 在 mvp/client/ 创建 Expo 项目，配置 Expo Router 文件式路由、React Native Web、TypeScript，搭建 Tab 导航
**Depends On:** none
**Acceptance Criteria:**
- [ ] `npx expo start --web` 可启动 Web 端
- [ ] Expo Router 文件式路由配置完成
- [ ] Tab 导航结构可见（首页/对话/进度/设置）
- [ ] TypeScript 配置正确，无编译错误
- [ ] 项目独立于 mvp/server/，有自己的 package.json

---

## R-082: 简易登录页

**Priority:** P0
**Status:** done
**Description:** 输入昵称即可进入主界面，用户身份存储在 AsyncStorage，支持退出清除
**Depends On:** R-081
**Acceptance Criteria:**
- [ ] 首次打开应用显示昵称输入页
- [ ] 输入昵称后跳转首页
- [ ] 昵称存储在 AsyncStorage，重启后自动登录
- [ ] 设置页可清除登录状态，返回登录页

---

## R-083: 首页 — 场景选择

**Priority:** P0
**Status:** done
**Description:** 从 /scenarios API 获取场景列表，展示为卡片式选择界面，含 CEFR 级别选择和用户信息
**Depends On:** R-081, R-088
**Acceptance Criteria:**
- [ ] GET /scenarios 返回数据后渲染场景卡片
- [ ] 每张卡片显示场景名称、描述、CEFR 级别、阶段数
- [ ] CEFR 级别选择器（A1-C2）
- [ ] 右上角显示用户昵称和头像
- [ ] 点击场景卡片进入对话页，传递 scenarioCode + cefrLevel

---

## R-084: 语音对话页 — WebSocket 连接管理

**Priority:** P0
**Status:** done
**Description:** 管理 WebSocket 连接生命周期（建立/心跳/断开重连），处理 connected/error 消息
**Depends On:** R-081, R-088
**Acceptance Criteria:**
- [ ] 进入对话页自动建立 WebSocket 连接
- [ ] 连接状态指示器（连接中/已连接/断开）
- [ ] 心跳 ping/pong 保持活跃
- [ ] 意外断开时显示提示并提供重连按钮
- [ ] 离开对话页时正确关闭连接

---

## R-085: 语音对话页 — 音频采集

**Priority:** P0
**Status:** done
**Description:** 浏览器麦克风采集音频，重采样为 16kHz PCM，通过 WebSocket audio_chunk 发送给服务端
**Depends On:** R-084
**Acceptance Criteria:**
- [ ] 请求麦克风权限，权限拒绝时显示友好提示
- [ ] 音频采集 + 重采样（48kHz → 16kHz s16le mono）
- [ ] 通过 WebSocket audio_chunk 消息发送 PCM 数据
- [ ] 麦克风按钮 4 种状态（空闲/录音/处理中/播放）正确切换

---

## R-086: 语音对话页 — TTS 音频接收与播放

**Priority:** P0
**Status:** done
**Description:** 接收服务端 tts_stream 消息（base64 PCM），解码为 AudioBuffer 并调度播放
**Depends On:** R-084
**Acceptance Criteria:**
- [ ] 接收 tts_stream 消息，base64 解码为 PCM s16le
- [ ] AudioContext 调度播放（无间隙拼接多个 chunk）
- [ ] isLast=true 时标记播放结束
- [ ] 播放状态正确更新 UI（播放中 → 空闲）

---

## R-087: 语音对话页 — 聊天界面 + 打断按钮

**Priority:** P0
**Status:** done
**Description:** 聊天气泡展示对话历史，实时 interim 字幕显示，barge-in 打断按钮
**Depends On:** R-085, R-086
**Acceptance Criteria:**
- [ ] 用户消息和 AI 消息分别以不同气泡样式渲染
- [ ] 实时 interim transcript 在用户气泡中动态更新
- [ ] final transcript 替换 interim 显示
- [ ] AI 回复文字同步显示在气泡中
- [ ] 打断按钮在 AI 播放时可点击
- [ ] 点击打断发送 barge_in 消息，服务端停止 TTS

---

## R-088: 后端 API 服务层封装

**Priority:** P0
**Status:** done
**Description:** 封装 HTTP 和 WebSocket 服务类，统一管理 API 基础 URL、错误处理、类型定义
**Depends On:** R-081
**Acceptance Criteria:**
- [ ] HttpService 封装 fetch（baseURL, GET/POST, 错误处理）
- [ ] WebSocketService 封装连接/发送/接收/关闭
- [ ] API 响应类型定义（Scenario, SessionConfig 等）
- [ ] 环境变量配置 API 地址（默认 localhost:8787）

---

## R-089: 会话报告页

**Priority:** P1
**Status:** done
**Description:** 会话结束后展示本轮对话的纠错汇总、语法分布、发音评分、改进建议
**Depends On:** R-081
**Acceptance Criteria:**
- [ ] 纠错列表显示（original → correction + 中文解释）
- [ ] 语法错误类型分布图表
- [ ] 发音评分可视化（如有数据）
- [ ] 词汇覆盖情况（已使用/建议学习）
- [ ] 改进建议列表
- [ ] 返回首页 / 再来一轮 按钮

---

## R-090: 学习进度页

**Priority:** P1
**Status:** done
**Description:** 展示历史学习统计数据，包括对话次数、总时长、分数趋势、场景覆盖
**Depends On:** R-081
**Acceptance Criteria:**
- [ ] 4 个统计卡片（对话次数/总时长/平均分数/活跃天数）
- [ ] CEFR 进度条显示当前级别和进度
- [ ] 分数趋势折线图
- [ ] 场景覆盖分布图
- [ ] 空数据时显示引导 CTA

---

## R-091: 设置页

**Priority:** P1
**Status:** done
**Description:** 用户信息编辑、音频偏好设置、CEFR 级别修改、关于信息
**Depends On:** R-081
**Acceptance Criteria:**
- [ ] 编辑昵称（同步更新 AsyncStorage）
- [ ] 麦克风/扬声器设备选择
- [ ] CEFR 级别修改
- [ ] 关于页面（版本号、项目信息）
- [ ] 退出登录按钮

---

## R-092: 响应式布局 + 设计系统

**Priority:** P1
**Status:** done
**Description:** 设计 Token 系统（颜色/字体/间距），Web 端适配桌面和平板布局，触摸友好
**Depends On:** R-081
**Acceptance Criteria:**
- [ ] 统一设计 Token（colors, typography, spacing, borderRadius）
- [ ] 桌面端（≥1024px）布局合理
- [ ] 平板端（768px-1023px）自适应
- [ ] 移动端（<768px）全屏体验
- [ ] 触摸目标最小 44×44pt
- [ ] 浅色/深色主题支持

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 7 | R-081 ~ R-088 |
| P1 | 4 | R-089 ~ R-092 |
| **Total** | **11** | R-081 ~ R-092 |

## Dependency Graph

```
R-081 (Expo 脚手架)
  ├─→ R-082 (登录页)
  ├─→ R-088 (API 服务层)
  │     ├─→ R-083 (场景选择)
  │     └─→ R-084 (WebSocket 连接)
  │           ├─→ R-085 (音频采集) ─┐
  │           └─→ R-086 (TTS 播放) ─┼─→ R-087 (聊天界面)
  ├─→ R-089 (会话报告)
  ├─→ R-090 (学习进度)
  ├─→ R-091 (设置页)
  └─→ R-092 (响应式布局)
```

---

## R-093: TTSBridge 句子级播放追踪

**Priority:** P0
**Status:** done
**Description:** 增强 TTSBridge.speak() 记录已播放和未播放的具体句子文本，返回结构化 PlaybackResult（而非仅 chunk 计数比例）
**Depends On:** none
**Acceptance Criteria:**
- [ ] `PlaybackResult` 包含 `heardSentences: string[]`, `unheardSentences: string[]`, `progressRatio: number`, `wasInterrupted: boolean`
- [ ] 正常播放完毕时 `unheardSentences` 为空数组
- [ ] 被打断时 `unheardSentences` 包含所有未播放的句子文本
- [ ] `speak()` 方法返回类型从 `Promise<void>` 改为 `Promise<PlaybackResult>`

---

## R-094: TTS 播放期间服务端语音打断检测

**Priority:** P0
**Status:** done
**Description:** TTS 播放期间持续监测 ASR 音频输入，检测用户开始说话时自动触发 barge-in，实现无按钮打断
**Depends On:** R-093
**Acceptance Criteria:**
- [ ] TTS 播放期间，ASR 音频持续流入 session-pipeline（当前已持续运行，需确认不因 processing 状态阻塞）
- [ ] 用户开口说话（RMS > 阈值，持续 ≥200ms）时自动触发 `onBargeIn("user_speaking")`
- [ ] 非语音噪声不触发打断（RMS 阈值 + 持续时间双重过滤）
- [ ] 打断后 ASR 立即进入 finalized 检测模式（≥800ms 静默后触发新轮次）

---

## R-095: 内容传达追踪模型

**Priority:** P0
**Status:** done
**Description:** 定义 DeliveryStatus 类型，在 session-pipeline 中将 TTS 播放结果转换为结构化传达状态，关联到每条 AI 回复
**Depends On:** R-093
**Acceptance Criteria:**
- [ ] `DeliveryStatus` 接口: `{ status: "heard" | "partial" | "unheard", heardSentences: string[], unheardSentences: string[], progressRatio: number, interruptReason?: "user_speaking" | "manual_stop" }`
- [ ] status 判定: `progressRatio >= 0.95 → "heard"`, `0 < progressRatio < 0.95 → "partial"`, `progressRatio === 0 → "unheard"`
- [ ] session-pipeline 中 AI 回复的 speak() 调用后，PlaybackResult 转为 DeliveryStatus 并传递到下游

---

## R-096: ConversationTurn 增加 deliveryStatus 字段

**Priority:** P0
**Status:** done
**Description:** 对话历史中 assistant 角色的 ConversationTurn 增加 deliveryStatus 字段，滑动窗口保留该字段
**Depends On:** R-095
**Acceptance Criteria:**
- [ ] `ConversationTurn` 中 assistant 角色 turn 包含 `deliveryStatus?: DeliveryStatus` 字段
- [ ] user 角色 turn 的 deliveryStatus 为 undefined
- [ ] 滑动窗口（last 20 turns）裁剪时 deliveryStatus 不丢失
- [ ] state.ts 中 ConversationTurn 接口定义更新

---

## R-097: LLM Prompt 注入未传达上下文

**Priority:** P0
**Status:** done
**Description:** conversation-tutor node 检测历史中未被用户听到的 AI 回复，在 prompt 中注入警告段落，防止 AI 误引用未传达内容（避免 "like I told you just now" 误判）
**Depends On:** R-096
**Acceptance Criteria:**
- [ ] 当历史对话中存在 `deliveryStatus.status !== "heard"` 的 assistant turn 时，prompt 添加 `## Unheard Content Warning` 段落
- [ ] 段落列出未传达的句子原文，明确指示 "The user did NOT hear the following content. Do NOT reference it as if the user already knows it."
- [ ] 无未传达内容时不添加该段落（prompt 不膨胀）
- [ ] AI 回复的自然度不受影响

---

## R-098: WebSocket 打断通知协议 \\(tts_interrupted\\)

**Priority:** P1
**Status:** done
**Description:** 新增 tts_interrupted 服务端→客户端消息类型，TTS 被打断后通知客户端打断详情和传达状态
**Depends On:** R-093, R-095
**Acceptance Criteria:**
- [ ] `TTSInterruptedMessage` schema: `{ type: "tts_interrupted", strategy: "immediate" | "wait" | "finish", progressRatio: number, timestamp: number }`
- [ ] 打断后立即通过 WebSocket 发送该消息给客户端
- [ ] 客户端可据此更新 UI（标记消息为"部分播放"）

---

## R-099: 手动打断 reason 链路完善

**Priority:** P1
**Status:** done
**Description:** 确保 barge_in 消息的 reason 字段在整个打断链路中正确传递和记录（WebSocket → session-pipeline → barge-in-handler → TTSBridge → DeliveryStatus）
**Depends On:** R-095
**Acceptance Criteria:**
- [ ] `session-pipeline.onBargeIn(reason)` 接收并传递 reason 参数
- [ ] reason 传递到 `handleBargeIn()` 和 `TTSBridge.interrupt()`
- [ ] `DeliveryStatus.interruptReason` 记录原始打断原因
- [ ] 日志记录 reason

---

## R-100: 话题库数据模型 \\(topics 表\\)

**Priority:** P0
**Status:** done
**Description:** 新增 topics 数据库表，每个话题关联场景，包含教学目标、难度、标签、关联词汇/语法、示例开场白
**Depends On:** none
**Acceptance Criteria:**
- [ ] `topics` 表字段: `id serial PK`, `scenarioId integer FK→scenarios`, `title text`, `description text`, `objective text`, `cefrLevel cefr_level_enum`, `difficulty integer CHECK 1-5`, `tags jsonb`, `vocabulary jsonb`, `grammar jsonb`, `sampleOpening text`, `createdAt timestamp`
- [ ] Drizzle schema 定义（schema.ts）
- [ ] DB migration 脚本生成
- [ ] Relations 定义（topics ↔ scenarios）

---

## R-101: 课程内容设计 — 话题数据填充

**Priority:** P0
**Status:** done
**Description:** 为现有 6 个场景各设计 15-20 个结构化话题，覆盖不同难度和子主题，编写 seed 脚本入库
**Depends On:** R-100
**Acceptance Criteria:**
- [ ] 每个场景 ≥ 15 个话题
- [ ] 每个话题有明确的 `objective`（描述教学目标）
- [ ] 难度分布合理（每个场景覆盖 difficulty 1-5）
- [ ] `sampleOpening` 提供自然的开场引导句
- [ ] Seed 脚本可执行入库（`npm run db:seed`）

---

## R-102: 用户知识画像 — 话题维度扩展

**Priority:** P0
**Status:** done
**Description:** learnerProfiles 新增 topicProfile JSONB 字段，追踪每个话题的练习次数、最后练习时间、掌握程度
**Depends On:** R-100
**Acceptance Criteria:**
- [ ] `learnerProfiles` 新增 `topicProfile` JSONB 字段，默认 `{}`
- [ ] `topicProfile` 结构: `{ [topicId: string]: { timesPracticed: number, lastPracticedAt: string, masteryLevel: number (0-1), totalHeardRatio: number } }`
- [ ] DB migration 包含字段添加
- [ ] 已有数据的行不受影响（默认值 `{}`）

---

## R-103: 话题使用历史表 \\(topic_history\\)

**Priority:** P0
**Status:** done
**Description:** 新增 topic_history 表，记录每次话题使用的详细数据（谁、什么时候、哪个话题、传达比例、掌握度变化）
**Depends On:** R-100
**Acceptance Criteria:**
- [ ] `topic_history` 表字段: `id serial PK`, `userId integer FK→users`, `topicId integer FK→topics`, `sessionId integer FK→sessions`, `roundIndex integer`, `heardRatio numeric`, `masteryDelta numeric`, `createdAt timestamp`
- [ ] Drizzle schema 和 relations 定义
- [ ] DB migration 脚本

---

## R-104: 自适应话题推荐引擎

**Priority:** P0
**Status:** done
**Description:** 创建 topic-recommender.ts，根据用户知识画像智能选择话题，考虑遗忘曲线、掌握度、历史兴趣
**Depends On:** R-101, R-102
**Acceptance Criteria:**
- [ ] `recommendTopic(userId, scenarioId): Promise<RecommendedTopic>` 签名
- [ ] 推荐算法包含加权评分: (1) 未练习过的话题 + 50% 权重 (2) lastPracticedAt 距今天数 × 遗忘系数 (3) masteryLevel 越低优先级越高 (4) heardRatio < 0.8 的话题重新推荐
- [ ] 返回结果包含 `reason` 字段解释推荐原因
- [ ] 新用户（无画像）随机选择 difficulty=2-3 的话题
- [ ] 话题库存耗尽时标记并重新循环（重置权重）
- [ ] 单元测试覆盖

---

## R-105: 会话初始化话题推荐集成

**Priority:** P0
**Status:** done
**Description:** session 初始化时调用 recommendTopic()，推荐结果注入 GraphRunner，替代硬编码 openingLine
**Depends On:** R-104
**Acceptance Criteria:**
- [ ] `SessionPipeline` 初始化时调用 `recommendTopic()`
- [ ] 推荐的话题信息注入到 `GraphRunner` 的 `sessionMeta.topicInfo`
- [ ] 日志记录推荐话题 ID 和原因
- [ ] 推荐失败时 fallback 到 scenario 默认 openingLine

---

## R-106: 动态开场白生成

**Priority:** P0
**Status:** done
**Description:** AI 第一条回复基于推荐话题的 objective + sampleOpening 动态生成，而非固定文本
**Depends On:** R-105
**Acceptance Criteria:**
- [ ] 首轮对话时，将推荐话题的 `objective`+`sampleOpening`+`vocabulary` 注入到 conversation-tutor 的 system prompt
- [ ] AI 根据用户 CEFR 等级和 AI 角色，基于话题自然生成包含开场白的首条回复
- [ ] 同一场景多次进入，开场白不同（基于推荐结果差异）
- [ ] 开场白仍遵循 conversation-tutor 规则（≤3 句、自然口语）

---

## R-107: 会话结束知识画像更新

**Priority:** P1
**Status:** done
**Description:** 会话 wrapup 阶段更新 learnerProfiles 的 topicProfile，写入 topic_history 记录
**Depends On:** R-102, R-103
**Acceptance Criteria:**
- [ ] 会话结束时更新 `topicProfile` 中对应话题的 timesPracticed、lastPracticedAt、masteryLevel
- [ ] `masteryLevel` 增量计算基于: 语法错误密度、发音得分、词汇使用多样性
- [ ] 写入 `topic_history` 记录（含 heardRatio）
- [ ] 更新操作在 session wrapup 阶段触发，不阻塞 TTS 播放

---

## R-109: API: GET /trace/sessions 接口

**Priority:** P0
**Status:** done
**Description:** 新增 `/trace/sessions` 接口，按 session 聚合 trace_runs，返回 session 列表及每 session 的轮次统计（场景名、轮次数、总耗时、首末轮时间）
**Depends On:** none
**Acceptance Criteria:**
- [ ] `GET /trace/sessions?limit=20` 返回 session 聚合列表
- [ ] 每条记录包含 `sessionId`, `scenarioName`, `roundCount`, `totalDurationMs`, `firstRoundAt`, `lastRoundAt`
- [ ] 支持 `?sessionId=N` 参数过滤单个 session
- [ ] 按 `lastRoundAt DESC` 排序

---

## R-110: Trace 页面侧边栏重构 — Session 一级列表

**Priority:** P0
**Status:** done
**Description:** 侧边栏从"run 平铺列表"改为"session 概览卡片"，每卡片显示 sessionId、场景名、轮次数、总耗时
**Depends On:** R-109
**Acceptance Criteria:**
- [ ] 侧边栏渲染 session 列表（替换原来的 run-by-run 列表）
- [ ] 每张 session 卡片显示：`Session #N`、场景名、轮次数（`N rounds`）、总耗时
- [ ] 卡片可点击展开/折叠，展开后显示该 session 下的 round 列表
- [ ] 无 session 数据时显示空状态提示
- [ ] 保留"刷新"按钮功能

---

## R-111: Trace 页面侧边栏 — Session 展开 Round 二级列表

**Priority:** P0
**Status:** done
**Description:** 点击 session 卡片展开该 session 下所有 round，每条 round 显示 roundIndex、用户输入摘要、耗时，点击 round 触发右侧详情加载
**Depends On:** R-110
**Acceptance Criteria:**
- [ ] 展开 session 后显示其下所有 round（按 roundIndex 排序）
- [ ] 每条 round 显示 `R{roundIndex}`、用户输入截断文本、耗时、时间
- [ ] 点击 round 触发 `loadRunDetail(id)` 加载右侧详情（复用现有逻辑）
- [ ] 当前选中的 round 高亮标记
- [ ] 同一时间只有一个 session 展开（手风琴模式）

---

## R-112: Trace 页面 — URL query 参数过滤

**Priority:** P1
**Status:** done
**Description:** 页面加载时读取 `?sessionId=N` 或 `?sessionId=N&roundIndex=M` query 参数，自动展开对应 session 并高亮，指定 roundIndex 时自动加载该轮详情
**Depends On:** R-110
**Acceptance Criteria:**
- [ ] 页面加载时检查 URL query `?sessionId=N`
- [ ] 有参数时自动展开该 session（跳过其他 session）
- [ ] `?sessionId=N&roundIndex=M` 时额外自动选中 Round M 并加载其 trace 详情
- [ ] session 不在列表中时正常显示所有 session
- [ ] URL 参数变化时响应更新

---

## R-113: Trace 详情区 — 适配二级导航

**Priority:** P0
**Status:** done
**Description:** 确保点击 round 后右侧详情区正常渲染 trace 详情（Gantt、Node Cards、IO），与现有 renderRunDetail 保持一致，只做必要的适配调整
**Depends On:** R-111
**Acceptance Criteria:**
- [ ] 点击 round 后右侧详情区正确显示 trace 详情
- [ ] Gantt 图、耗时分布 bar、Node Cards、用户输入/AI 输出 全部正常渲染
- [ ] 详情区空状态提示更新为"选择一条 trace 记录"
- [ ] 运行测试用例后自动刷新 session 列表，新 trace 可见

---

---

## R-108: 删除 Demo 目录

**Priority:** P0
**Status:** done
**Description:** 删除 demo/ 目录，清理 monorepo workspace 配置和所有 demo 引用
**Depends On:** none
**Acceptance Criteria:**
- [ ] `demo/` 目录完全删除
- [ ] 根目录 `package.json` 的 workspaces 移除 demo 引用
- [ ] `mvp/shared/` 对 demo 的依赖清理（如有）
- [ ] 项目 `npm install` 正常
- [ ] MVP Server `npm run build` 正常

---

## Summary

| Feature | Priority | Count | Items |
|---|---|---|---|
| TTS 打断 + 未传达追踪 | P0 | 5 | R-093 ~ R-097 |
| | P1 | 2 | R-098 ~ R-099 |
| 话题推荐 + 知识画像 | P0 | 7 | R-100 ~ R-106 |
| | P1 | 1 | R-107 |
| Demo 清理 | P0 | 1 | R-108 |
| Trace 页面 Session 聚合 | P0 | 4 | R-109 ~ R-113 |
| | P1 | 1 | R-112 |
| **Total** | | **21** | R-093 ~ R-113 |

## Dependency Graph

```
Feature 1: TTS 打断 + 未传达追踪
───────────────────────────────────
R-093 (句子级追踪) ─┬─→ R-094 (服务端语音打断)
                    ├─→ R-095 (传达追踪模型) ─→ R-096 (对话历史增强)
                    │                              └─→ R-097 (LLM Prompt注入)
                    └─→ R-098 (WebSocket通知协议) [P1]

R-099 (手动打断reason) ─→ R-095 (依赖DeliveryStatus类型)

Feature 2: 话题推荐 + 知识画像
───────────────────────────────────
R-100 (topics表) ─┬─→ R-101 (话题数据填充) ─→ R-104 (推荐引擎) ─→ R-105 (会话集成)
                  │                                                       └─→ R-106 (动态开场白)
                  ├─→ R-102 (画像话题扩展) ─→ R-107 (会话结束更新) [P1]
                  └─→ R-103 (topic_history表)

R-104 也依赖 R-102

Feature 3: Demo 清理
───────────────────────────────────
R-108 — 独立，可与其他 Feature 并行

Feature 4: Trace 页面 Session 聚合
───────────────────────────────────
R-109 (API: /trace/sessions)
  └─→ R-110 (侧边栏 Session 一级列表)
        └─→ R-111 (展开 Round 二级列表)
              ├─→ R-112 (URL 过滤) [P1]
              └─→ R-113 (详情区适配)
```

---

---

## R-114: 外教最佳实践策略文档

**Priority:** P0
**Status:** done
**Description:** 将调研成果（纠错分层、反馈方式选择、L1使用策略、角色锚定规则、鼓励优先原则）整理为结构化策略参考文档 `devflow/teaching-strategy.md`
**Depends On:** none
**Acceptance Criteria:**
- [x] 纠错三级过滤规则（communication > grammar > style）
- [x] CEFR × 反馈方式对照表（A1-C1 各自适用的反馈类型和频率）
- [x] 角色锚定规则（场景角色 vs 教学人格的优先级和冲突处理）
- [x] 双语支持规则（A1/A2 中英双语，B1+ 基本禁用）
- [x] 鼓励优先原则（纠错前先肯定、一个 turn 最多一个教学点）
- [x] 疲劳度感知规则（fatigue > 0.6 时轻策略，> 0.8 时仅维持对话）

---

## R-115: Learner Profile 数据注入 Teaching Engine

**Priority:** P0
**Status:** done
**Description:** teaching-engine node 读取 learnerProfiles 数据（cefrSubScores、vocabMastery、grammarWeakness、stats），注入到 LLM 上下文消息中
**Depends On:** none
**Acceptance Criteria:**
- [x] `teaching-engine.node.ts` 的 `buildContextMessage()` 包含 learner profile 数据段落
- [x] 注入字段：CEFR 级别、子维度分数（vocabulary/grammar/pronunciation/fluency）、已知词汇 sample（top 10）、语法弱点（errorRate > 0.3 的项）、总练习次数和分钟数
- [x] profile 数据缺失时（新用户）优雅降级，返回 null
- [x] profile 数据不增加 LLM 调用延迟（单次 DB 查询 + 字符串拼接）
- [x] `LearnerProfileSnapshot` 类型定义在 state.ts，SessionMeta 可选携带

---

## R-116: Teaching Engine Prompt 重构 — 分层教学策略

**Priority:** P0
**Status:** done
**Description:** 重写 `teaching-engine.system.ts` 的 prompt，将 R-114 策略文档中的所有规则编码为 LLM 可执行的决策指令
**Depends On:** R-114, R-115
**Acceptance Criteria:**
- [x] 纠错三级过滤：明确 "仅沟通阻断型错误必须处理"、"语法错误视水平和阶段决定"、"表达优化建议仅 B2+ 且非角色沉浸场景"
- [x] 分级反馈方式：A1/A2 仅纠阻断型+双语辅助、B1 自然 recast+偶尔显式、B2 可涉及表达升级、C1 降低频率聚焦语域/风格
- [x] 角色锚定：场景角色优先，绝不为了纠错跳出角色；强角色场景（hotel/restaurant/interview）教学必须藏在台词后
- [x] 双语支持：A1/A2 关键句附中文翻译，B1+ 不主动用中文
- [x] 鼓励优先：每次纠正前先肯定，一个 turn 最多一个教学点
- [x] 疲劳度感知：fatigue > 0.6 选用 lighter strategy，> 0.8 仅 follow_up_question
- [x] prompt 长度合理（约 90 行，在原 54 行的 2 倍以内）
- [x] prompt 输出格式（JSON schema）保持与现有 conversation-tutor 兼容

---

## R-117: 端到端教学姿态验证

**Priority:** P1
**Status:** done
**Description:** 使用 trace 历史数据或手动测试，验证新 prompt 下不同 CEFR 等级的教学行为差异：低水平不纠语法+双语辅助、高水平减少干预频率
**Depends On:** R-116
**Acceptance Criteria:**
- [ ] A1/A2 场景：确认不触发 expression_upgrade 策略，关键句含中文翻译
- [ ] B1 场景：确认 expression_upgrade 仅在 core phase 触发
- [ ] B2 场景：确认 active_correction 和 expression_upgrade 合理分布
- [ ] 角色场景（hotel/interview）：确认教学不破坏角色沉浸感
- [ ] 所有等级：确认一个 turn 的 teachingInstructions 不超过 1 条

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 3 | R-114 ~ R-116 |
| P1 | 1 | R-117 |
| **Total** | **4** | R-114 ~ R-117 |

## Dependency Graph

```
R-114 (策略文档) ──┐
                    ├─→ R-116 (Prompt 重构) ─→ R-117 (验证)
R-115 (数据注入) ──┘
```

---

---
## R-118: 修复 trace-writer 硬编码 "skip" 状态

**Priority:** P0
**Status:** done
**Description:** `trace-writer.ts:69` 将 pronunciation-evaluator 无条件标记为 `"skip"`，改为根据 output 实际内容判断状态
**Depends On:** none
**Acceptance Criteria:**
- [x] status 判定逻辑：`pronunciationEvaluation !== null && scores.overall > 0` → `"ok"`，否则 `"skip"`
- [x] 其他 node 的状态保持 `"ok"` 不变
- [x] `/trace` 页面发音节点不再始终显示灰色 "skipped"

---

## R-119: 确认 Tencent SOE 发音评估器实装

**Priority:** P0
**Status:** done
**Description:** SOE 适配器代码已存在，确认 `.env` 配置、Factory 切换生效、端到端验证发音评分产出
**Depends On:** R-118
**Acceptance Criteria:**
- [x] `.env` 中 `PRONUNCIATION_PROVIDER=tencent-soe` + 3 个 TENCENT_* 凭证已配置
- [x] 通过 `/test/text` + audioBase64 发音频，trace 中 pronunciationEvaluation 包含真实评分
- [x] SOE API 错误时有 graceful fallback（不阻塞 pipeline）

---

## R-120: 更新 text_evaluator benchmark cases

**Priority:** P0
**Status:** done
**Description:** 补齐 `input_snapshot` 新字段（abilityScore、kgWeaknesses、enrichedTranscript），审查 53 条 criteria 对齐当前 CEFR 分级 prompt
**Depends On:** none
**Acceptance Criteria:**
- [x] `input_snapshot` 新增 `abilityScore`、`kgWeaknesses`、`enrichedTranscript`、`fluencyMetrics` 字段
- [x] 缺 C1/C2 的 scenario 补充 5-8 条 cases（目前仅 cross-level 有 C1，C2 为 0）
- [x] 过时的 `expected_output` 更新为匹配当前 prompt 的实际输出格式

---

## R-121: 创建 MockPronunciationAdapter

**Priority:** P1
**Status:** done
**Description:** 在 benchmark 中创建 mock adapter，返回固定发音分数（不调外部 API），通过依赖注入使 benchmark CLI 使用 mock
**Depends On:** none
**Acceptance Criteria:**
- [x] `MockPronunciationAdapter` 实现 `PronunciationProvider` 接口
- [x] 支持 3 档预设：`high`（整体90+）、`medium`（整体70-80）、`low`（整体50-60）
- [x] benchmark CLI 根据 `BENCH_MOCK_PRONUNCIATION=true` 使用 mock
- [x] 正常启动时（非 benchmark）仍使用真实 provider

---

## R-122: 合成 pronunciation_evaluator golden cases

**Priority:** P1
**Status:** done
**Description:** 生成 15-20 条发音评估 node cases，覆盖不同分数段、无音频、phoneme 错误等场景
**Depends On:** R-121
**Acceptance Criteria:**
- [x] 3 条 high-score cases（accuracy 90+）
- [x] 3 条 medium-score cases（accuracy 60-80）
- [x] 3 条 low-score cases（accuracy 30-60）
- [x] 2 条 audioBuffer=null 的边界 cases
- [x] 3 条含 phoneme errors 的 cases（验证音素错误映射）
- [x] 2 条空 transcript 的鲁棒性 cases
- [x] 每条 case 的 `node` 字段为 `pronunciation_evaluator`

---

## R-123: 合成 scene_evaluator golden cases

**Priority:** P2
**Status:** done
**Description:** 生成 10-15 条场景评估 node cases，覆盖场景匹配、阶段感知、角色一致性
**Depends On:** none
**Acceptance Criteria:**
- [x] 5 条不同场景匹配 cases（daily/travel/business/interview/ielts）
- [x] 3 条阶段感知 cases（warmup/core/wrapup 不同阶段预期）
- [x] 3 条角色一致性 cases（确保 AI 回复不跳出角色）
- [x] 2 条边界 cases（无上下文、极短输入）
- [x] 每条 case 的 `node` 字段为 `scene_evaluator`

---

## R-124: 从 trace_runs 导出历史对话

**Priority:** P1
**Status:** done
**Description:** 从数据库 trace_runs 表选取 20 条覆盖多场景/CEFR/质量的真实对话，导出为结构化数据
**Depends On:** none
**Acceptance Criteria:**
- [x] 覆盖 ≥ 3 个场景（daily/travel/business 等）
- [x] 覆盖 ≥ 3 个 CEFR 级别（A2/B1/B2 等）
- [x] 包含质量差异（高质量回复 + 有改进空间的回复）
- [x] 导出脚本或手动 SQL 可复现

---

## R-125: 历史对话转 TurnCase + 生成 criteria

**Priority:** P1
**Status:** done
**Description:** 将 20 条导出对话转为 TurnCase 格式，调用 LLM 补生成每条 criteria，写入 `cases/turn/real-conversations.jsonl`
**Depends On:** R-124
**Acceptance Criteria:**
- [x] 每条 case 包含 `case_id`、`user_input`、`scenario`、`cefr`、`expected_response_criteria`
- [x] 每条 case 至少 3 个 criteria 维度（correctness + teaching_quality 必须）
- [x] 文件写入 `demo/benchmarks/cases/turn/real-conversations.jsonl`
- [x] `turn/` 目录自动创建

---

## R-126: 重跑 benchmark + 验证通过率

**Priority:** P0
**Status:** done
**Description:** 全部调整完成后运行 `tsx benchmarks/cli.ts run` + `report`，验证整体通过率 ≥ 80%
**Depends On:** R-120, R-121, R-122, R-123, R-125
**Acceptance Criteria:**
- [x] `tsx demo/benchmarks/cli.ts run` 成功执行，覆盖所有 3 个 node + turn level
- [x] 整体 pass_rate ≥ 80%
- [x] 各维度 avg_score ≥ 3
- [x] `tsx demo/benchmarks/cli.ts report` 产出 HTML 报告
- [x] 无 regression（与上次 run 对比，如有）

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 4 | R-118 ~ R-120, R-126 |
| P1 | 4 | R-121 ~ R-122, R-124 ~ R-125 |
| P2 | 1 | R-123 |
| **Total** | **9** | R-118 ~ R-126 |

## Dependency Graph

```
R-118 (fix trace skip) ─→ R-119 (confirm SOE wired)
R-120 (update text_evaluator cases) ─────────────────────┐
R-121 (mock pronunciation adapter) ─→ R-122 (pron cases) ─┤
R-123 (scene_evaluator cases) ────────────────────────────┼─→ R-126 (re-run benchmark)
R-124 (export history) ─→ R-125 (convert TurnCase) ──────┘
```

---



## R-127: 延长 Chain Window 超时 (800ms → 2000ms)

**Priority:** P0
**Status:** done
**Description:** 将 `FINALIZED_PAUSE_MS` 从 800ms 改为 2000ms，给用户更多中途停顿续接窗口
**Depends On:** none
**Acceptance Criteria:**
- [x] `FINALIZED_PAUSE_MS` 常量值改为 2000
- [x] 相关日志输出反映新超时值
- [x] 现有 finalized 回调行为不变（仅超时时长变化）

---

## R-128: ASRBridge 提交后保留 chunks + 合并 + isPending 状态

**Priority:** P0
**Status:** done
**Description:** 提交后不清理 `finalizedChunks` 和 `audioChunks`，新语音到达时合并到已有数据上；新增 `isPending` 属性供 SessionPipeline 查询
**Depends On:** R-127
**Acceptance Criteria:**
- [x] `finalizedCallback` 触发后 `finalizedChunks` 不立即清空
- [x] 新 audio 到达时若处于 `isPending` 状态，新 chunk 追加到已有 chunks 末尾（text 拼接、words 合并）
- [x] audio buffer 同样追加合并
- [x] 新增 `get isPending(): boolean` 属性
- [x] `isPending` 在 callback 完成后（SessionPipeline 通知）恢复为 false

---

## R-129: SessionPipeline 可撤回提交 + 重提交

**Priority:** P0
**Status:** done
**Description:** SessionPipeline 追踪飞行中的 `graphRunner.run()` Promise，检测到新音频时取消旧请求并等待 ASRBridge 重新提交合并后的文本
**Depends On:** R-128
**Acceptance Criteria:**
- [x] `onFinalizedText` 回调中存储当前 `run()` Promise 引用
- [x] `onAudio` 中检测 `asrBridge.isPending === true` 时，标记当前 run 为 `cancelled`
- [x] cancelled run 的结果不触发 TTS 播放、错误记录、trace 写入
- [x] 合并后的新 EnrichedTranscript 通过同一 `onFinalizedText` 路径重新提交
- [x] `/test/text` 手动文本输入路径行为不变

---

## R-130: 验证 + 边界处理

**Priority:** P1
**Status:** done
**Description:** 端到端验证合并场景，处理边界情况（连续多次撤回、ASR 空结果、session 结束时 pending 状态）
**Depends On:** R-129
**Acceptance Criteria:**
- [x] 用户停顿 1.5s → 继续说话 → 两句合并为完整一句提交
- [x] 用户停顿 > 2s → 正常提交，不延迟
- [x] 连续 2 次撤回合并正常（A → 撤回 → A+B → 撤回 → A+B+C）
- [x] session stop() 时若有 pending run，正确清理不泄漏
- [x] ASR 返回空文本时不触发合并逻辑

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 3 | R-127 ~ R-129 |
| P1 | 1 | R-130 |
| **Total** | **4** | R-127 ~ R-130 |

## Dependency Graph

```
R-127 (延长 Chain Window 超时)
  └─→ R-128 (ASRBridge 保留 chunks + 合并 + isPending)
        └─→ R-129 (SessionPipeline 可撤回提交 + 重提交)
              └─→ R-130 (验证 + 边界处理)
```

---

## R-131: Session Pool 多用户并发

**Priority:** P0
**Status:** done
**Description:** 将 `server.ts` 中全局单例 `testRunner` 替换为 `Map<sessionId, GraphRunner>` 的 Session Pool，支持多用户同时对话
**Depends On:** none
**Acceptance Criteria:**
- [ ] `SessionPool` 类管理 `Map<string, GraphRunner>`，提供 `create/get/delete/has` 方法
- [ ] `POST /test/session` 创建 session 后注册到 SessionPool
- [ ] `POST /test/text` 通过 sessionId 从 SessionPool 获取对应 runner
- [ ] `/test/reset` 和 `/test/trace-demo` 适配 SessionPool 模式
- [ ] SessionPool 单例在 server 生命周期内有效
- [ ] 服务重启时 SessionPool 为空，不持久化 runner 实例

---

## R-132: WebSocket 多 Session 路由

**Priority:** P0
**Status:** done
**Description:** ws-manager 支持按 sessionId 路由消息到对应的 SessionPool runner，每个 WebSocket 连接绑定独立 session
**Depends On:** R-131
**Acceptance Criteria:**
- [ ] WebSocket 连接握手时校验 `sessionId` 参数
- [ ] `wsManager` 维护 `wsConn → sessionId` 映射，消息路由到 SessionPool 中的 runner
- [ ] 同一 sessionId 允许多个 ws 连接（断线重连场景）
- [ ] 连接关闭时从路由表移除，不删除 SessionPool 中的 runner（保留重连能力）
- [ ] `/test/text` 和 WebSocket 路径通过同一个 SessionPool 协作（不冲突）
- [ ] 现有 WebSocket 消息协议不变（audio_chunk / barge_in / tts_stream 等）

---

## R-133: Session 持久化

**Priority:** P1
**Status:** done
**Description:** 会话元信息和对话历史写入 DB，服务重启后 session 数据不丢失
**Depends On:** R-131
**Acceptance Criteria:**
- [ ] sessions 表写入 session 创建信息（userId, scenarioId, cefrLevel, phase, status, created_at）
- [ ] 每轮对话结束写入 conversation_turns 表（sessionId, roundIndex, role, text, corrections JSONB, pronunciation JSONB）
- [ ] GraphRunner 初始化时从 DB 恢复 conversationHistory 和 roundIndex
- [ ] 服务重启后，已有的 session 可通过 API 恢复（但不自动 resume runner）
- [ ] 持久化写入为 fire-and-forget，不阻塞对话主流程

---

## R-134: 用户身份最简方案

**Priority:** P0
**Status:** done
**Description:** 前端传昵称，服务端生成匿名 user ID 并写入 DB，无需注册/密码
**Depends On:** none
**Acceptance Criteria:**
- [ ] `POST /users/anonymous` 接收 `{ nickname: string }` → 创建 user 记录 → 返回 `{ userId: string, nickname: string }`
- [ ] userId 格式为 `anon_<nanoid(12)>`，确保不可猜测
- [ ] users 表新增 `anonymous_id` 字段（唯一索引）
- [ ] 前端将 userId + nickname 存入 localStorage，后续请求携带 userId
- [ ] 首次登录用户自动调用 `/users/anonymous`，已有 userId 的用户直接复用
- [ ] 不做密码/邮箱/手机号注册

---

## R-135: Web 客户端脚手架

**Priority:** P0
**Status:** done
**Description:** 在 `mvp/web/` 创建独立前端项目，配置 React + TypeScript + Vite，对接 MVP Server
**Depends On:** none
**Acceptance Criteria:**
- [ ] `mvp/web/` 独立 package.json，依赖 react / react-dom / vite / typescript
- [ ] Vite 配置 dev server proxy `/api` → `localhost:8787`，`/ws` → `ws://localhost:8787/ws`
- [ ] 入口 index.html + App.tsx 组装路由
- [ ] 复用 demo/ 的设计 token（colors, typography, spacing）
- [ ] `npm run dev` 启动开发服务器，干净页面渲染

---

## R-136: 场景选择页

**Priority:** P0
**Status:** done
**Description:** 从 `/scenarios` API 获取场景列表，渲染场景卡片并支持 CEFR 筛选，点击进入对话页
**Depends On:** R-134, R-135
**Acceptance Criteria:**
- [ ] 页面加载时调用 `GET /scenarios` 获取场景列表
- [ ] 每个场景显示名称、描述、AI 角色、CEFR 级别标签、阶段数
- [ ] CEFR 级别筛选（A1-C2 按钮组，默认显示全部）
- [ ] 用户昵称显示在顶部（从 localStorage 读取）
- [ ] 未登录用户先显示昵称输入页（调用 `/users/anonymous`）
- [ ] 点击场景卡片 → `POST /test/session` 创建 session → 跳转对话页

---

## R-137: 语音对话页

**Priority:** P0
**Status:** done
**Description:** WebSocket 音频采集/播放 + 聊天气泡 + 麦克风按钮状态机 + 打断交互，完成完整语音对话
**Depends On:** R-132, R-134, R-135
**Acceptance Criteria:**
- [ ] 页面加载时建立 WebSocket 连接（携带 sessionId）
- [ ] 连接状态指示器（已连接/连接中/断开，显示重连按钮）
- [ ] 浏览器麦克风采集 → 重采样 16kHz PCM → WebSocket audio_chunk 发送
- [ ] 接收 tts_stream 消息 → base64 解码 PCM → AudioContext 调度播放
- [ ] 聊天气泡展示对话历史（user 右对齐 / AI 左对齐，不同样式）
- [ ] interim transcript 实时更新在用户气泡中
- [ ] 麦克风按钮 4 态切换（idle/listening/processing/playing）
- [ ] 打断按钮（AI 播放时可用，发送 barge_in 消息）
- [ ] 文本输入 fallback（textarea 发送文本，跳过 ASR）
- [ ] 麦克风权限拒绝时显示提示 + 自动切换到文本模式
- [ ] 离开页面时关闭 WebSocket 连接

---

## R-138: 会话结束报告

**Priority:** P1
**Status:** done
**Description:** 会话结束后展示本轮纠错汇总、发音评分和改进建议
**Depends On:** R-137
**Acceptance Criteria:**
- [ ] 会话结束时通过 WebSocket 或 HTTP 获取报告数据
- [ ] 纠错列表（original → correction + 中文解释），按类型分组
- [ ] 发音评分展示（Accuracy/Fluency/PronScore，如有数据）
- [ ] 改进建议列表
- [ ] "再来一轮" 按钮 → 返回场景选择页
- [ ] "查看进度" 按钮占位（跳转占位页或 toast 提示"Coming soon"）

---

## R-139: 测试工具入口分离

**Priority:** P2
**Status:** done
**Description:** /test 和 /trace 保留为开发者调试入口，生产用户界面不暴露
**Depends On:** R-135
**Acceptance Criteria:**
- [ ] 生产路径（`/` 场景选择页）不包含 /test 和 /trace 的链接
- [ ] /test 和 /trace 保持现有功能不变，直接访问 URL 可用
- [ ] client 端不引用 test.html 或 trace.html

---

## R-140: ASR Chain-Window 合并

**Priority:** P1
**Status:** done
**Description:** 实现 chain-window 合并方案（现有 R-127~R-130），减少中途停顿导致的截断
**Depends On:** R-132
**Acceptance Criteria:**
- [ ] `FINALIZED_PAUSE_MS` 从 800ms 延长到 2000ms
- [ ] ASRBridge 提交后保留 `finalizedChunks` 和 `audioChunks`，新增语音到达时合并
- [ ] SessionPipeline 可撤回已提交的 run + 合并后重新提交
- [ ] 连续多次合并正确（停顿→继续→再继续 场景）
- [ ] session stop() 时 pending run 正确清理，无泄漏

---

## R-141: AI 响应感知优化

**Priority:** P1
**Status:** done
**Description:** loading 状态文案和 typing indicator，改善用户等待体验
**Depends On:** R-137
**Acceptance Criteria:**
- [ ] 用户说完后（finalized），麦克风按钮进入 processing 状态，显示 "AI is thinking..."
- [ ] TTS 播放时显示 "AI is speaking..."，播放完毕回到 listening 状态
- [ ] LLM 响应超过 3s 时显示第二行文案（"Crafting a response..." / "Almost there..."）
- [ ] 状态文案使用 English 且符合教学场景语境

---

## R-142: 错误降级体验

**Priority:** P1
**Status:** done
**Description:** 网络断开、AI 超时等错误场景的优雅降级处理
**Depends On:** R-137
**Acceptance Criteria:**
- [ ] WebSocket 意外断开时 toast 提示 + 自动重连（3 次，指数退避）
- [ ] 重连成功后自动恢复当前 session 状态（消息历史不丢失）
- [ ] 3 次重连失败后显示手动重试按钮
- [ ] LLM 调用超时（>15s）时显示友好提示 + 自动重试
- [ ] 麦克风权限被撤销时提示 + 切换文本模式
- [ ] 所有错误不影响已渲染的消息历史

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 6 | R-131, R-132, R-134, R-135, R-136, R-137 |
| P1 | 5 | R-133, R-138, R-140, R-141, R-142 |
| P2 | 1 | R-139 |
| **Total** | **12** | R-131 ~ R-142 |

## Dependency Graph

```
Phase 1: Server 产品化
─────────────────────────
R-131 (Session Pool) ─→ R-132 (WS 多 Session 路由)
R-134 (用户身份)     — 独立，可并行

Phase 2: Web 客户端
─────────────────────────
R-135 (Web 脚手架) ─┬─→ R-136 (场景选择页) — depends: R-134
                    ├─→ R-137 (语音对话页) — depends: R-132, R-134
                    ├─→ R-138 (会话报告)   — depends: R-137
                    └─→ R-139 (测试分离)   — depends: R-135

Phase 3: 体验打磨
─────────────────────────
R-140 (ASR 断句)     — depends: R-132
R-141 (AI 感知优化)  — depends: R-137
R-142 (错误降级)     — depends: R-137
```

---

## R-143: 删除 LiveKit 集成代码

**Priority:** P0
**Status:** done
**Description:** 删除 `mvp/server/src/livekit/` 目录，移除 server.ts 中所有 LiveKit import 和路由，清理 package.json 中 LiveKit 依赖
**Depends On:** none
**Acceptance Criteria:**
- [ ] `mvp/server/src/livekit/` 目录完全删除
- [ ] `server.ts` 中无 LiveKit 相关 import
- [ ] `server.ts` 中无 LiveKit 相关路由（/rooms, /tokens 等）
- [ ] `package.json` 中移除 `@livekit/rtc-node`, `livekit-server-sdk` 依赖
- [ ] `npm run build` 编译通过
- [ ] `npm run dev:mvp` 服务正常启动

---

## R-144: 删除 Expo 客户端

**Priority:** P0
**Status:** done
**Description:** 删除 `mvp/client/` 整个目录，清理根 package.json workspaces 引用
**Depends On:** none
**Acceptance Criteria:**
- [ ] `mvp/client/` 目录完全删除
- [ ] 根 `package.json` workspaces 移除 `mvp/client` 引用
- [ ] `npm install` 无错误

---

## R-145: 删除 Vite Web 客户端 + LiveKit 二进制

**Priority:** P0
**Status:** done
**Description:** 删除 `mvp/web/` 目录、`mvp/livekit-bin/`、`mvp/livekit-server.z*`、`mvp/docker-compose.yml`
**Depends On:** none
**Acceptance Criteria:**
- [ ] `mvp/web/` 目录完全删除
- [ ] `mvp/livekit-bin/` 目录完全删除
- [ ] `mvp/livekit-server.z*` 文件删除
- [ ] `mvp/docker-compose.yml` 删除
- [ ] `npm install` 无错误
- [ ] `npm run build` 编译通过

---

## R-146: 服务端清理 — 未使用代码路径

**Priority:** P1
**Status:** done
**Description:** 审查 server.ts 和 pipeline 代码，移除未使用的适配器、配置项，简化 server.ts 路由
**Depends On:** R-143
**Acceptance Criteria:**
- [ ] server.ts 中无未使用的 import
- [ ] 未使用的 env 配置项清理
- [ ] `/test` 和 `/trace` 路由保留
- [ ] `npm run build` + `npm test` 通过

---

## R-147: 新建 Web 客户端 — 基础框架

**Priority:** P0
**Status:** done
**Description:** 创建 `mvp/server/chat.html`，作为用户向 AI 口语陪练页面，由 Hono 在 GET /chat 提供服务。对标 /test 页面核心功能，去掉所有调试面板
**Depends On:** R-143
**Acceptance Criteria:**
- [ ] `GET /chat` 返回 chat.html 页面
- [ ] 页面有用户向设计风格（非调试工具外观）
- [ ] 昵称输入 + localStorage 持久化
- [ ] 页面加载无 console error
- [ ] 不包含 /test 或 /trace 的链接

---

## R-148: Web 客户端 — 场景选择 + 会话创建

**Priority:** P0
**Status:** done
**Description:** 场景卡片列表 + CEFR 筛选 + 创建会话
**Depends On:** R-147
**Acceptance Criteria:**
- [ ] GET /scenarios 加载场景列表，渲染为卡片
- [ ] CEFR 筛选按钮组（A1-C2 + All）
- [ ] 点击场景卡片 → POST /sessions 创建会话
- [ ] 创建成功后进入对话页

---

## R-149: Web 客户端 — 语音对话页

**Priority:** P0
**Status:** done
**Description:** WebSocket 语音对话完整循环（ASR → AI → TTS），对标 /test 页面核心功能
**Depends On:** R-147
**Acceptance Criteria:**
- [ ] WebSocket 连接 ws://host/ws?sessionId=N
- [ ] 连接状态指示器（connecting/connected/disconnected）
- [ ] 麦克风采集 + 16kHz PCM 重采样 + WebSocket audio_chunk 发送
- [ ] 服务端 VAD 自动打断（用户开口时停止 TTS）
- [ ] 实时 interim 字幕显示
- [ ] AI 回复 tts_audio MP3 播放
- [ ] 聊天气泡（用户右对齐 / AI 左对齐）
- [ ] 打断按钮（AI 播放时可点击）
- [ ] 文字输入兜底（textarea 发送文本）
- [ ] 麦克风权限拒绝时自动切换到文字模式
- [ ] 语法纠错展示（original → correction + 类型）
- [ ] 离开页面时关闭 WebSocket

---

## R-150: Web 客户端 — 会话结束报告

**Priority:** P1
**Status:** done
**Description:** 会话结束后展示纠错汇总和改进建议
**Depends On:** R-149
**Acceptance Criteria:**
- [ ] 点击结束按钮 → 获取报告数据
- [ ] 纠错列表显示（original → correction + 中文解释）
- [ ] "再来一轮"按钮 → 返回场景选择页

---

## R-151: 端到端验证

**Priority:** P0
**Status:** done
**Description:** 完整走通语音对话流程，验证所有组件正常工作
**Depends On:** R-143, R-144, R-145, R-146, R-147, R-148, R-149, R-150
**Acceptance Criteria:**
- [ ] 服务端精简后编译 + 测试通过
- [ ] 打开 /chat 页面 → 输入昵称 → 看到场景卡片
- [ ] 选择场景 → 进入对话页 → WebSocket 连接成功
- [ ] 开场白 TTS 播放正常
- [ ] 用户说话 → ASR 识别 → AI 回复 → TTS 播放 完整循环 ≥ 3 轮
- [ ] 打断功能正常
- [ ] 文字输入兜底正常
- [ ] 结束会话 → 报告页正常
- [ ] /test 页面仍可正常使用（调试入口不受影响）

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 7 | R-143 ~ R-145, R-147 ~ R-149, R-151 |
| P1 | 2 | R-146, R-150 |
| **Total** | **9** | R-143 ~ R-151 |

## Dependency Graph

```
Phase 1: 服务端精简（并行）
─────────────────────────
R-143 (删除 LiveKit) ─┬─→ R-146 (清理未使用代码)
R-144 (删除 Expo)     ─┤
R-145 (删除 Vite Web) ─┘

Phase 2: Web 客户端（顺序）
─────────────────────────
R-147 (基础框架)
  ├─→ R-148 (场景选择 + 会话)
  └─→ R-149 (语音对话页)
        └─→ R-150 (会话报告)

Phase 3: 验证
─────────────────────────
R-151 (端到端验证) ← depends on ALL
```

---

## R-152: 用户音频留存 (Blob URL)

**Priority:** P0
**Status:** done
**Description:** 录音结束后将音频数据保留为浏览器本地 blob URL（WAV 格式），页面刷新后清除，不上传服务端
**Depends On:** none
**Acceptance Criteria:**
- [x] 录音结束后生成 blob URL（WAV 格式）
- [x] blob URL 存储在消息对象中，页面内可复用
- [x] 页面刷新后 blob URL 自动释放
- [x] 不向服务端上传音频数据

---

## R-153: 用户消息波形条 + 回放

**Priority:** P0
**Status:** done
**Description:** 用户消息气泡旁展示音频波形动画条（与 AI 消息 `.msg-wavebar` 风格一致），点击可回放用户录音
**Depends On:** R-152
**Acceptance Criteria:**
- [x] 用户有音频输入时，消息旁显示波形条
- [x] 波形条样式与 AI 消息一致（7 根竖线 + `wf-breathe` 动画）
- [x] 点击波形条使用 `<audio>` 或 AudioContext 播放 blob URL
- [x] 播放时有视觉反馈（动画状态变化）
- [x] 纯文本输入（无音频）时不显示波形条

---

## R-154: 用户消息原文展示

**Priority:** P0
**Status:** done
**Description:** ASR 转写原文默认展示在用户消息气泡中，作为只读参考
**Depends On:** none
**Acceptance Criteria:**
- [x] 转写原文直接可见，无需切换
- [x] 原文为只读展示，不可直接编辑

---

## R-155: 用户消息翻译按钮

**Priority:** P1
**Status:** done
**Description:** 用户消息支持翻译按钮，复用现有 `/test/translate` 接口，与 AI 消息翻译能力对齐
**Depends On:** none
**Acceptance Criteria:**
- [x] 用户消息旁显示翻译按钮（与 AI 消息翻译按钮样式一致）
- [x] 点击翻译按钮调用 `/test/translate` 接口
- [x] 翻译结果展示方式与 AI 消息翻译一致（含关键词标签）

---

## R-156: 用户消息修正文本行

**Priority:** P1
**Status:** done
**Description:** 原文下方提供独立的修正文本编辑行，用户可输入正确的文本（纠正 ASR 误识别），不影响原文展示
**Depends On:** R-154
**Acceptance Criteria:**
- [x] 原文下方显示"修正"按钮，点击后展开独立编辑行
- [x] 编辑行默认预填原文内容，用户可直接修改
- [x] 修正文本独立存储，原文始终保持不变
- [x] 修正文本为空时，TTS 等后续操作回退到原文

---

## R-157: 修正文本 TTS 播放

**Priority:** P1
**Status:** done
**Description:** 用修正后的文本调用 TTS 播放正确发音，让用户学习如何正确发音
**Depends On:** R-156
**Acceptance Criteria:**
- [x] 用户消息显示 TTS 播放按钮
- [x] 有修正文本时播放修正文本，无修正文本时播放原文
- [x] 调用 `/test/tts` 接口，行为与 AI 消息 TTS 一致
- [x] 播放时按钮显示播放状态

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 3 | R-152 ~ R-154 |
| P1 | 3 | R-155 ~ R-157 |
| **Total** | **6** | R-152 ~ R-157 |

## Dependency Graph

```
R-152 (音频留存) ─→ R-153 (波形条 + 回放)

R-154 (原文展示) ─→ R-156 (修正文本行) ─→ R-157 (TTS 播放修正文本)

R-155 (翻译按钮) — 独立
```

## R-158: `/test/polish` API 接口

**Priority:** P0
**Status:** done
**Description:** 新增后端 `/test/polish` 端点，接收 `{ originalText, chineseIntent }`，LLM 以原文为基础参考中文意图润色，只替换局部词汇，保持语序结构不变
**Depends On:** none
**Acceptance Criteria:**
- [x] POST `/test/polish` 接收 originalText + chineseIntent 参数
- [x] LLM prompt 约束：保持原文语序结构，仅替换局部单词/短语
- [x] 返回 `{ polishedText }` JSON
- [x] 错误时返回 `{ error: "..." }`

---

## R-159: 场景 A："其实我想说的是…" 润色

**Priority:** P0
**Status:** done
**Description:** 用户消息气泡工具栏增加"其实我想说的是…"按钮，点击展开中文输入区，提交后调用 `/test/polish`，结果作为新英文行展示
**Depends On:** R-158
**Acceptance Criteria:**
- [x] 工具栏显示"其实我想说的是…"按钮
- [x] 点击展开中文 textarea，含提交和取消
- [x] 提交中显示 loading 状态
- [x] 润色结果作为新增文本行展示，配独立 🔊 按钮
- [x] 三行并存：ASR 原文 / 修正文本 / AI 润色文本

---

## R-160: 场景 B："我想说…" 中译英

**Priority:** P0
**Status:** done
**Description:** 输入框附近"我想说…"按钮，用户输入中文 → LLM 翻译为地道英文（无原文参照），结果展示在输入框上方参考区
**Depends On:** none
**Acceptance Criteria:**
- [x] 输入框旁显示"我想说…"按钮
- [x] 点击弹出中文输入区
- [x] 翻译结果展示在输入框上方参考区
- [x] 翻译结果有 🔊 朗读按钮
- [x] 结果仅参考，不自动发送

---

## R-161: 场景 C："回复建议"

**Priority:** P0
**Status:** done
**Description:** 输入框附近"回复建议"按钮，LLM 基于对话上下文生成英文回复范例，展示在输入框上方参考区
**Depends On:** none
**Acceptance Criteria:**
- [x] 输入框旁显示"回复建议"按钮
- [x] 点击基于对话上下文生成回复范例
- [x] 范例展示在输入框上方参考区
- [x] 范例有 🔊 朗读按钮
- [x] 结果仅参考，不自动发送

---

## R-162: 朗读按钮图标化

**Priority:** P1
**Status:** done
**Description:** 所有英文文本行的"朗读"/"TTS"文字按钮统一改为 🔊 纯图标按钮
**Depends On:** none
**Acceptance Criteria:**
- [x] AI 消息 TTS 按钮改为 🔊 图标
- [x] ASR 原文朗读按钮改为 🔊 图标
- [x] 修正文本朗读按钮改为 🔊 图标
- [x] AI 润色文本朗读按钮为 🔊 图标
- [x] 场景 B 翻译结果朗读按钮为 🔊 图标
- [x] 场景 C 回复建议朗读按钮为 🔊 图标
- [x] 图标 hover tooltip 显示"朗读"

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 4 | R-158 ~ R-161 |
| P1 | 1 | R-162 |
| **Total** | **5** | R-158 ~ R-162 |

## Dependency Graph

```
R-158 (/test/polish API) ─→ R-159 (场景 A: "其实我想说的是…")

R-160 (场景 B: "我想说…") — 独立

R-161 (场景 C: "回复建议") — 独立

R-162 (朗读按钮图标化) — 独立
```

---
*Tracked by DevFlow. Do not edit manually.*
