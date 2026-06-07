# Architecture Decision Record

> Generated: 2026-06-06
> Source: /devflow:clarify — 架构评审与方向对齐

---

## 决策概述

对核心"英语外教问答"工作流中的 Agent 编排架构进行评审和重构，基于市场调研和学术研究数据做出以下决策：

1. **合并下游串行 Agent → Response Agent**（减少关键路径 LLM 调用）
2. **Safety Guard 异步化**（不阻塞 TTS）
3. **扩展并行评估层**（增加流利度 + 场景适切性）

---

## 调研依据

### 竞品架构调研（2025-2026）

| 产品 | 融资/规模 | 评估维度 | 技术路线 | 核心发现 |
|------|----------|---------|---------|---------|
| **Speak** | $160M+ | 对话流畅度为主，语法为辅 | 自研 Conformer-CTC ASR + wav2vec2 音素模型 | 核心对话引擎**不依赖 LLM**；ASR 延迟平均 1.6s |
| **ELSA Speak** | $70M+ | 音素级发音 | 专有语音模型 | 无对话能力，纯发音训练 |
| **Praktika** | $50M+ | 5维度：发音、语法、词汇、语速/流利度、语调 | 实时反馈引擎（0.1s 延迟） | 唯一声称多维实时评估的产品 |
| **Duolingo** | 上市公司 | 基于可理解度的发音评分 | 自研模型 | Spearman 0.82 与专家评分相关 |
| **OpenAI Realtime** | — | speech-to-speech 端到端 | gpt-realtime（<500ms） | 推荐架构：前线Agent直接对话 + 复杂推理异步委托 |

**核心结论**：没有一家头部 AI 语言学习产品采用多 Agent LLM 编排做实时对话。Speak 和 ELSA 的核心评估都用专有非 LLM 模型。OpenAI 官方推荐的语音架构是"前线Agent直接对话 + 后端异步分析"。

### 多 Agent vs 单 Agent 学术研究（2025）

| 研究 | 发现 |
|------|------|
| arXiv:2511.15755（2025.11） | 6 Agent 网状架构：P95 延迟 18s, $8-12/query；重构为 2 Agent 状态机 → 3s, $0.40/query, 准确率损失<1% |
| arXiv:2505.18286（2025.05） | 随前沿 LLM 能力提升，多 Agent 的边际优势在缩小；推荐混合级联方案 |
| arXiv:2604.19299（2026.04） | 小模型(<10B)上，单 Agent+工具是最佳平衡；多 Agent 增加开销但收益有限 |
| Stevens 经济分析（2025） | 多 Agent 的 token 消耗是单 Agent 的 3.7-15 倍，协调开销占大头 |

**核心结论**：多 Agent 的优势在于复杂决策场景的质量确定性，但代价是 3-15× 成本和延迟。对于语音对话场景，应在关键路径上精简 LLM 调用，将分析移到异步层。

### 口语评估维度学术共识（2025）

10+ 篇论文共识的 5 个标准评估维度：

| 维度 | 定义 | AI 可靠性 |
|------|------|---------|
| 发音 | 音段+超音段特征 | 专有模型高（Spearman 0.82），通用 LLM 弱 |
| 语法准确度 | 形态+句法 | LLM 可靠 |
| 词汇资源 | 丰富度+适切性 | LLM 可靠 |
| 流利度 | 语速+停顿+填充词 | 纯信号处理，不需要 LLM |
| 语篇连贯 | 逻辑结构+话题发展 | LLM 可做，仍在研究阶段 |

新兴研究维度（2025，无消费级产品验证）：

| 维度 | 研究来源 | 状态 |
|------|---------|------|
| 语用适切性/场景一致性 | SpeechRole benchmark（98角色/111k对话）, DRAME 11维评估框架 | 研究阶段，LLM 可评估 |
| 情绪/信心检测 | Praktika 声称包含 | L2 学习者的"紧张"与"思考外语"声学特征无法区分 |

---

## 架构决策

### 决策 1：合并 Teaching Engine + Prompt Assembly + Conversation Tutor → Response Agent

**Before:**
```
[Text Evaluator ∥ Pronunciation] → Teaching Engine(LLM) → Prompt Assembly → Conversation Tutor(LLM) → Safety Guard(LLM) → END
串行层级: 3
LLM调用: 3次串行
延迟: 4-10s
```

**After:**
```
[Text Evaluator ∥ Pronunciation ∥ Scene Evaluator ∥ Fluency] → Response Agent(LLM) → END
                                                                   │
                                                         (async) Safety Guard
串行层级: 2
LLM调用: 1次串行（并行层取max）
延迟目标: 2-3s
```

**依据**：教学策略决策和回复生成是信息强依赖的上下游。将它们拆分到两个 LLM 调用中，"Teaching Engine 输出 JSON → Prompt Assembly 拼字符串 → Conversation Tutor 理解并执行"的信息传递链路会丢失上下文。合并到一个 LLM 调用中消除了信息损失，同时减少一次串行 LLM 往返。

**Response Agent 输出格式**：
```json
{
  "strategy": "active_correction",
  "reasoning": "用户犯了goed错误...",
  "teachingInstructions": ["..."],
  "targetVocabulary": null,
  "correctionTarget": "goed",
  "response": "Oh, you went to the store yesterday? Nice!"
}
```
策略元数据保留在 state 中用于 traces 和监控，`response` 字段直接发给 TTS。

### 决策 2：Safety Guard 异步化

**Before**: 串行 LLM 调用，阻塞 TTS，最多 retry 2 次后 fail-open

**After**: fire-and-forget 异步调用，不阻塞响应。安全问题仅记录日志。

**依据**：
- OpenAI 官方推荐异步 guardrails："text generates faster than audio synthesis, creating a window for safety checks"
- 当前 safety guard 已经在 2 次 retry 后 fail-open，async 消除了这个无意义的等待
- 教学对话场景的安全风险远低于客服/销售场景

### 决策 3：扩展并行评估层

**Before**: 2 个并行 Agent（Text Evaluator + Pronunciation Evaluator）

**After**: 2 个并行 LLM Agent（Text + Scene）+ 1 个非 LLM 评估（Pronunciation）+ 1 个信号处理器（Fluency）

#### 3.1 新增：场景适切性评估（Scene Evaluator）

- **技术路线**：并行 LLM Agent，和 Text Evaluator 同级
- **输入**：场景定义 + 用户回复 + 对话历史
- **输出**：适切性评分 + 问题描述（JSON）
- **指令判断依据**：
  - SpeechRole benchmark（98角色/111k对话）验证了 LLM 可评估 role-playing fidelity
  - DRAME 框架的 local scene fit 维度验证了 contextual appropriateness 的可评估性
  - 6 个教学场景（ielts/toefl/daily/travel/business/interview）是产品差异化竞争力
- **延迟**：与 Text Evaluator 并行，不增加总延迟
- **LLM 选择**：独立 Agent key `"scene-evaluator"`，使用轻量模型

#### 3.2 新增：流利度计算（Fluency Calculator）

- **技术路线**：纯信号处理，不做 LLM 调用
- **实现位置**：ASR Bridge 层，在构建 EnrichedTranscript 时附加
- **计算指标**：
  - 语速（words per minute），基于 word.startMs/endMs
  - 停顿时长（silence duration between words）
  - 填充词密度（um/uh/like 等）
- **延迟**：<100ms
- **教学应用**：流利度异常时 Teaching Strategy 调整难度/给予鼓励
- **依据**：Praktika 以 0.1s 延迟做流利度反馈；Gnowsis 多模态模型（2025）证实流利度是所有口语评估系统的必要维度

#### 3.3 暂缓：情绪/信心检测

- **不做的依据**：2025 年多项研究发现 AI 对 L2 学习者的情绪检测准确率低
- **替代方案**：fatigueIndicator（Teaching Strategist 异步更新，基于轮数+时长+用户回复长度）作为代理指标

---

## 调整后的完整架构

```
Client Audio
    │
    ▼
ASR Bridge ──→ ASR Provider (Deepgram / Paraformer)
    │                │
    │                └── word-level timestamps → Fluency Calculator (wpm, pause, fillers)
    │
    ▼ (≥800ms silence / finalized)
EnrichedTranscript + FluencyMetrics
    │
    ▼
LangGraph StateGraph ─────────────────────────────────────────┐
    │                                                          │
    ├── Step 1 (Parallel, max latency wins):                  │
    │   ├── Text Evaluator (LLM) ──→ grammar/word errors      │
    │   ├── Scene Evaluator (LLM) ──→ appropriateness score   │
    │   ├── Pronunciation (Azure API) ──→ phoneme scores      │
    │   └── [Future: more evaluators...]                      │
    │                                                          │
    ├── Step 2 (Serial):                                      │
    │   └── Response Agent (1 LLM call)                       │
    │       ├── 策略决策 (internal)                            │
    │       └── 自然回复生成 (response field)                  │
    │                                                          │
    └── Step 3 (Async, fire-and-forget):                      │
        └── Safety Guard (LLM) ──→ log issues only            │
    │
    ▼
TTS Bridge ──→ sentence-by-sentence streaming → Client
    │
    └── PlaybackResult → DeliveryStatus → next turn's context
```

### 异步分析层（非关键路径，周期性运行）

```
Teaching Strategist (每5-8轮, 异步LLM)
    └── 更新 Redis Agenda (phase, focus, fatigue, wrapup)

长期记忆写入 (每轮, 异步):
    ├── Text errors → grammarWeakness
    ├── Scene issues → topicProfile
    ├── Pronunciation scores → profile
    └── Fluency metrics → profile.stats
```

---

## 变更清单

### 新增文件
- `mvp/server/src/prompts/response-agent.system.ts` — 统一 Response Agent prompt
- `mvp/server/src/agents/nodes/response-agent.node.ts` — Response Agent 节点
- `mvp/server/src/agents/nodes/scene-evaluator.node.ts` — 场景适切性评估节点
- `mvp/server/src/prompts/scene-evaluator.system.ts` — 场景评估 prompt
- `mvp/server/src/pipeline/fluency-calculator.ts` — 流利度计算器

### 修改文件
- `mvp/server/src/adapters/types.ts` — 添加 scene-evaluator, response-agent 到类型
- `mvp/server/src/adapters/llm/config.ts` — 添加模型配置
- `mvp/server/src/adapters/factory.ts` — 注册新 Agent
- `mvp/server/src/agents/state.ts` — 移除 assembledPrompt, guardRetries, guardVerdict；新增 sceneEvaluation, fluencyMetrics
- `mvp/server/src/agents/graph.ts` — 重构为 2节点（evaluators→responseAgent）
- `mvp/server/src/agents/graph-runner.ts` — async safety guard, fluency metrics 注入
- `mvp/server/src/agents/nodes/safety-guard.node.ts` — 导出 checkSafety
- `mvp/server/src/agents/trace-writer.ts` — 移除废弃字段，新增新字段
- `mvp/server/src/pipeline/enriched-transcript.ts` — 附加 fluency metrics
- `mvp/server/src/pipeline/asr-bridge.ts` — 集成 fluency calculator

---

### 决策 4：放弃 Proactive Agent 独立子系统

**Before**: `agents/proactive/` 独立子系统（6 个文件），包含 ProactiveTrigger → evaluateInterrupt → resolveConflict → pushHint 完整链路

**After**: 
- 代码切换检测（`detectCodeSwitch`）移到主流程预处理（ASR 后、评估前），作为 transcriptText 的标记属性
- 打断机制完全放弃（AI 主动打断用户）
- Proactive Agent 子系统整体移除

**依据**：
- **行业验证**：没有任何消费级 AI 口语产品实现"AI 主动打断用户"。Duolingo Roleplay 的 teacher-takes-over 只是超时接话，不是打断
- **延迟不可行**：要在用户说话中途判断是否打断，需要 <500ms 完成 ASR→分析→决策，常规 LLM 做不到
- **UX 风险**：打断用户说话在文化上具有冒犯性，用户测试普遍反感
- **准确率问题**：半句话的 ASR 精度远低于完整句子，误判率极高
- **替代方案充分**：行业采用"说完即评"（Post-Utterance Immediate Feedback）模式 — ELSA <300ms，Speak <500ms，和我们架构中对齐

**保留的代码切换功能**：
- `detectCodeSwitch()` 保留，是纯正则匹配（非 LLM），零延迟
- 移到 ASR Bridge 层，在 EnrichedTranscript 中附加 codeSwitch 标记
- 用途：当检测到 major code-switch 时，Response Agent 可以在回复中引导用户用英语表达

### 决策 5：Teaching Strategist 三层更新频率 + Knowledge Graph

**Before**: 每 5-8 轮异步触发一次，Redis Agenda 1 小时 TTL，session 结束即丢

**After**: 三层频率 + 跨 session 持久化 Knowledge Graph

| 层级 | 触发时机 | 做什么 | 延迟要求 |
|------|---------|--------|---------|
| **L1：每轮** | graph-runner.run() 完成后 | 记录 errors → DB，更新简单计数器 | <50ms (DB write) |
| **L2：每 3-5 轮** | 累计 ≥3 条新错误 或 话题切换 | LLM 异步更新 Redis Agenda（activeFocus, difficultyDelta, shouldWrapup） | 不阻塞 |
| **L3：每 session** | session 结束 | 更新 Knowledge Graph，重算薄弱节点优先级 + 半衰期 | session 边界 |

**依据**：
- **Duolingo BirdBrain**：每次答题后立即更新 proficiency model（毫秒级），对应我们的 L1 每轮记录
- **Duolingo HLR**：每个 session 结束后重算词汇半衰期 ĥ，对应我们的 L3 KG 更新
- **Speak**：0.1s 延迟逐句纠错 + session 结束后生成 Focus Review + 更新 Knowledge Graph
- **行业共识**：口语产品的"原子单位"是每次发言，应在每轮记录错误。更深层的策略调整（KG、半衰期）在 session 边界做

**Knowledge Graph 设计方向**（参考 Speak）：
- 节点：技能点（语法点、词汇、发音音素、场景适切性）
- 边：依赖关系（如"过去式 → 现在完成时"）
- 每个节点附带：错误计数、最后错误时间、纠正次数、半衰期
- L3 更新：基于本 session 的错误分布，重算各节点优先级，决定下个 session 的 activeFocus

### 决策 6：Pronunciation Evaluator 接线 — 腾讯云 SOE

**Before**: `pronunciationEvaluatorNode` 是 stub，直接返回 null。`evaluatePronunciation()` 函数已实现但从未被调用（缺少 audio buffer）

**After**: 
- 接入**腾讯云 SOE（智聆口语评测）**作为发音评估提供商
- SessionPipeline 累积音频 buffer，传入 graph-runner
- 节点从 stub 改为真正调用 `evaluatePronunciation()`
- 新建 `mvp/server/src/adapters/pronunciation/tencent-soe.adapter.ts`，实现 `PronunciationProvider` 接口

**选型依据**：

| 厂商 | 后付费 (元/万次) | 预付费最低 (元/万次) |
|------|--------|-----------|
| 腾讯云 SOE | 50 | **9.9** |
| 科大讯飞 星火 | — | 16.5 |
| 阿里云 科教 | 40 | 20 |
| 有道智云 | 50 | 36.6 |

腾讯云 SOE 性价比最优，功能对标 Azure（音素级诊断、英/美音区分、离线 SDK），适配器模式保证后续可低成本切换。

**技术要点**：
- SOE API 鉴权：腾讯云标准签名（SecretId + SecretKey）
- 在并行层运行，不增加关键路径延迟
- Audio buffer 由 SessionPipeline 在 ASR 转发时同步累积

---

## 决策汇总

| # | 决策 | 状态 |
|---|------|:---:|
| 1 | Teaching Engine + Conversation Tutor → Response Agent（合并串行 LLM） | ✅ 已实现 |
| 2 | Safety Guard 异步化 | ✅ 已实现 |
| 3 | 扩展并行评估层（Scene Evaluator + Fluency Calculator） | ✅ 已实现 |
| 4 | 放弃 Proactive Agent 独立子系统，保留 code-switch 检测 | 待实现 |
| 5 | Teaching Strategist 三层更新频率 + Knowledge Graph | 待实现 |
| 6 | Pronunciation Evaluator 接入腾讯云 SOE | 待实现 |

---

## 风险与缓解

| 风险 | 缓解 |
|------|------|
| Response Agent JSON 解析失败（response 字段含未转义引号） | parse错误时用 regex 提取 response 文本；fallback 到通用回复 |
| 合并后策略决策质量下降 | prompt 明确分离两个职责；如果质量不达标可改为同一次调用内的两阶段输出（先要求输出strategy，再要求输出response） |
| Safety Guard 异步化后不安全内容到达用户 | 当前已 fail-open；教学场景安全风险低；问题日志化用于监控 |
| 并行 Agent 增多导致最慢 Agent 拖累整体延迟 | 每个 Agent 独立设置 maxTokens 和时间上限；长期可考虑轻量模型 |
| Scene Evaluator 过度纠正破坏对话自然性 | prompt 强调"场景一致但非强制，学生主动引导话题是能力体现" |
