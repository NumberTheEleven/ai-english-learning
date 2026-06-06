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
**Status:** pending
**Description:** MVP Server 的 `asr-bridge.ts` 将 `language` 从 `"en"` 改为 `"multi"`，WebSocket URL 添加 `endpointing=100` 参数，`ASRConfig` 接口扩展支持 `endpointing` 可选字段
**Depends On:** none
**Acceptance Criteria:**
- [ ] `asr-bridge.ts` 中 `language` 参数从 `"en"` 改为 `"multi"`
- [ ] DeepgramAdapter WebSocket URL 包含 `endpointing=100` 参数
- [ ] `ASRConfig` 接口新增可选 `endpointing?: number` 字段
- [ ] 现有 Deepgram 连接和转写功能不受影响

---

## R-071: Deepgram `language=multi` 配置 — Demo 前端

**Priority:** P0
**Status:** pending
**Description:** Demo 前端的 `deepgram.adapter.ts` 和 `asr-stream.ts` 默认 language 改为 `"multi"`，WebSocket URL 添加 `endpointing=100` 参数
**Depends On:** none
**Acceptance Criteria:**
- [ ] `deepgram.adapter.ts` 默认 language 从 `"en-US"` 改为 `"multi"`
- [ ] `asr-stream.ts` 默认 language 从 `"en-US"` 改为 `"multi"`
- [ ] WebSocket URL 包含 `endpointing=100` 参数
- [ ] Demo 前端 Deepgram 连接和转写功能正常

---

## R-072: 百炼 Paraformer 环境变量与配置

**Priority:** P0
**Status:** pending
**Description:** 定义百炼平台所需的环境变量和配置结构，包括 API Key、WebSocket endpoint、model name
**Depends On:** none
**Acceptance Criteria:**
- [ ] `.env.example` 添加 `DASHSCOPE_API_KEY` 和 `ASR_PROVIDER` 变量
- [ ] 创建 Paraformer 配置常量（WebSocket endpoint URL、默认 model name）
- [ ] 配置文档说明各变量用途

---

## R-073: ParaformerAdapter — MVP Server 适配器

**Priority:** P0
**Status:** pending
**Description:** 实现 Paraformer 实时语音识别适配器，遵循现有 `ASRProvider` 接口，通过 WebSocket 流式连接百炼 Paraformer 实时识别 API
**Depends On:** R-072
**Acceptance Criteria:**
- [ ] 实现 `ASRProvider` 接口（name, startSession, sendAudio, onTranscript, endSession）
- [ ] WebSocket 流式连接百炼 Paraformer 实时识别 API
- [ ] 音频格式：16kHz、mono、16-bit PCM (linear16)
- [ ] 解析 Paraformer 返回结果为 `ASRTranscript`（含 interim/final 区分、confidence）
- [ ] 逐词置信度解析（如果 Paraformer 支持）
- [ ] 连接断开和错误处理正常

---

## R-074: ASRBridge 解耦 — 使用 Factory

**Priority:** P0
**Status:** pending
**Description:** ASRBridge 不再直接 `new DeepgramAdapter()`，改为通过 Provider Factory 获取 ASR Provider 实例（依赖注入）
**Depends On:** R-073
**Acceptance Criteria:**
- [ ] `ASRBridge` 构造函数接受 `ASRProvider` 实例参数
- [ ] `ASRBridge` 内部不再 import `DeepgramAdapter`
- [ ] 现有使用 `ASRBridge` 的代码通过 Factory 传入 Provider
- [ ] ASRBridge 功能（音频转发、finalized 检测、EnrichedTranscript 构建）不受影响

---

## R-075: Factory 支持 ASR Provider 切换

**Priority:** P0
**Status:** pending
**Description:** Factory 的 `getASR()` 根据环境变量 `ASR_PROVIDER` 选择 Deepgram 或 Paraformer，默认保持 Deepgram（向后兼容）
**Depends On:** R-073
**Acceptance Criteria:**
- [ ] `getASR()` 读取 `ASR_PROVIDER` 环境变量（值为 `deepgram` 或 `paraformer`）
- [ ] 默认值为 `deepgram`（向后兼容，无需配置即可运行）
- [ ] 选择 `paraformer` 时返回 `ParaformerAdapter` 实例
- [ ] 日志打印当前使用的 ASR Provider 和 model

---

## R-076: ParaformerAdapter — Demo 前端适配器

**Priority:** P1
**Status:** pending
**Description:** Demo 前端版本的 Paraformer 适配器，与 Demo 的 `ASRStreamCallback` 接口兼容
**Depends On:** R-072
**Acceptance Criteria:**
- [ ] 实现 Demo 前端的适配器接口（connect, sendAudio, sendFinal, disconnect）
- [ ] 浏览器 WebSocket 连接百炼 Paraformer API
- [ ] 解析结果触发 `onInterimTranscript` / `onFinalTranscript` 回调
- [ ] 错误处理与现有 Deepgram 适配器行为一致

---

## R-077: Demo 前端 ASR Provider 切换

**Priority:** P1
**Status:** pending
**Description:** Demo 前端 `ASRStream` 支持选择 Deepgram 或 Paraformer 作为 ASR 后端
**Depends On:** R-076
**Acceptance Criteria:**
- [ ] `ASROptions` 新增 `provider?: "deepgram" | "paraformer"` 字段
- [ ] `ASRStream.start()` 根据 provider 选择对应适配器
- [ ] 默认 provider 为 `deepgram`（向后兼容）
- [ ] 两种 provider 下 ASRStream 生命周期管理一致

---

## R-078: 中英混合识别验证 — Deepgram

**Priority:** P0
**Status:** pending
**Description:** 验证 Deepgram `language=multi` 模式下中英混合音频的正确识别，以及后置处理层（code-switch.ts, text-scrubber.ts）的兼容性
**Depends On:** R-070, R-071
**Acceptance Criteria:**
- [ ] 中英混合音频测试：中文词（如"宽敞"）保留为汉字输出，不被音译为英文
- [ ] `code-switch.ts` 的 CJK 正则检测在 multi 模式输出上正常工作
- [ ] `text-scrubber.ts` 的置信度处理在 multi 模式输出上正常工作
- [ ] 纯英文音频识别质量不下降

---

## R-079: 中英混合识别验证 — Paraformer

**Priority:** P0
**Status:** pending
**Description:** 验证 Paraformer 中英混合音频的正确识别，以及后置处理层的兼容性
**Depends On:** R-073
**Acceptance Criteria:**
- [ ] 中英混合音频测试：中文词正确保留为汉字
- [ ] Paraformer 输出与 `code-switch.ts` CJK 检测兼容
- [ ] Paraformer 输出与 `text-scrubber.ts` 置信度处理兼容
- [ ] 纯英文音频识别质量可接受

---

## R-080: ParaformerAdapter 单元测试

**Priority:** P1
**Status:** pending
**Description:** 为 ParaformerAdapter 编写单元测试，覆盖适配器生命周期、结果解析、错误处理
**Depends On:** R-073
**Acceptance Criteria:**
- [ ] Mock WebSocket 测试 startSession → sendAudio → onTranscript → endSession 流程
- [ ] 测试 Paraformer 返回结果正确解析为 ASRTranscript（含 interim/final）
- [ ] 测试 WebSocket 连接错误时的错误处理
- [ ] 测试 sendAudio 在连接未就绪时的静默处理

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

*Tracked by DevFlow. Do not edit manually.*
