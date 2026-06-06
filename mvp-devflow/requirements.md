# Requirements Checklist — MVP Pipeline Trace

> Generated: 2026-06-06
> Source: /devflow:breakdown
> Input: /devflow:clarify — Pipeline Trace 实时可视化 + 历史存储 + 瀑布图
> Scope: mvp/server

---

## REQ-1: 实时 Trace（/test 页面集成）

### R-040: Trace 面板嵌入

**Priority:** P0
**Status:** pending
**Description:** /test 页面每条 AI 回复下方新增可展开的 trace 面板，默认折叠
**Depends On:** R-041
**Acceptance Criteria:**
- [ ] 每条 AI 消息下方出现 trace 展开按钮
- [ ] 点击后展开显示 6 个节点的 trace 卡片
- [ ] 面板样式与现有 test.html 暗色主题一致

---

### R-041: 节点数据展示

**Priority:** P0
**Status:** pending
**Description:** trace 面板展示每个节点的 input/output/timing/状态
**Depends On:** none
**Acceptance Criteria:**
- [ ] 每个节点显示：名称、耗时、状态(ok/skip/error)
- [ ] 展开节点卡片后显示 input（from state）和 output（to state）
- [ ] 耗时超过 5s 的节点标记为 slow（黄色）
- [ ] conversationHistory 等长字段截断显示（>500字）

---

### R-042: API 返回 trace

**Priority:** P0
**Status:** pending
**Description:** /test/text 端点的 JSON 响应中已包含 trace 数组（现有功能确认）
**Depends On:** none
**Acceptance Criteria:**
- [ ] `POST /test/text` 响应 body 包含 `trace: NodeTrace[]`
- [ ] 前端从响应中提取 trace 并渲染到面板

---

## REQ-2: 历史回放（数据库存储 + 查看）

### R-043: trace_runs 表

**Priority:** P0
**Status:** pending
**Description:** 新增 trace_runs 表，每轮管线执行一条记录
**Depends On:** none
**Acceptance Criteria:**
- [ ] 字段：id, sessionId, roundIndex, userText, aiResponse, totalDurationMs, stateSnapshot(jsonb), createdAt
- [ ] Drizzle schema 定义在 `db/schema.ts`
- [ ] `drizzle-kit push` 建表成功

---

### R-044: trace_nodes 表

**Priority:** P0
**Status:** pending
**Description:** 新增 trace_nodes 表，每个节点一条记录，FK 到 trace_runs
**Depends On:** R-043
**Acceptance Criteria:**
- [ ] 字段：id, traceRunId(FK), nodeName, durationMs, input(jsonb), output(jsonb), startTime, endTime, status
- [ ] Drizzle schema 定义 + relations
- [ ] `drizzle-kit push` 建表成功

---

### R-045: 历史查询 API

**Priority:** P1
**Status:** pending
**Description:** 新增 API 端点查询历史 trace 数据
**Depends On:** R-043, R-044
**Acceptance Criteria:**
- [ ] `GET /trace/runs?limit=50` 返回最近 N 轮 trace_runs
- [ ] `GET /trace/runs/:id` 返回单轮完整数据（含 trace_nodes）
- [ ] 支持按 sessionId 筛选

---

### R-046: /trace 页面加载历史

**Priority:** P1
**Status:** pending
**Description:** /trace 页面从数据库加载历史数据而非每次重新跑
**Depends On:** R-045
**Acceptance Criteria:**
- [ ] 页面顶部显示历史轮次列表
- [ ] 点击历史轮次展示完整 trace 详情
- [ ] 保留 "Run 3 Test Cases" 按钮可实时跑新数据

---

## REQ-3: 瀑布图可视化

### R-047: Gantt 时间线

**Priority:** P1
**Status:** pending
**Description:** 在 trace 面板中新增 Gantt 式时间线，展示节点执行时序
**Depends On:** R-041, R-044
**Acceptance Criteria:**
- [ ] 横轴为时间（ms），纵轴为节点名称
- [ ] 每个节点渲染为一个色条，长度 = durationMs，位置 = startTime
- [ ] 并行节点（text-evaluator + pronunciation-evaluator）在同一时间段并排显示
- [ ] 色条颜色按节点类型区分（与现有 NODE_META 一致）

---

### R-048: 依赖关系标注

**Priority:** P1
**Status:** pending
**Description:** 在瀑布图上标注节点间的依赖箭头
**Depends On:** R-047
**Acceptance Criteria:**
- [ ] evaluators → teachingEngine → promptAssembly → conversationTutor → safetyGuard 连线
- [ ] 并行节点用虚线框标注 "parallel"
- [ ] 箭头在 CSS/SVG 中实现（无第三方图表库）

---

### R-049: 耗时占比汇总

**Priority:** P2
**Status:** pending
**Description:** 瀑布图下方显示各节点耗时占比的横向堆叠条
**Depends On:** R-047
**Acceptance Criteria:**
- [ ] 100% 宽度的堆叠条，每段代表一个节点的 durationMs
- [ ] hover 显示 "节点名: Xms (Y%)"
- [ ] 颜色与瀑布图色条一致

---

## REQ-4: 异步写入

### R-050: EventEmitter 机制

**Priority:** P0
**Status:** pending
**Description:** GraphRunner 集成 Node.js EventEmitter，管线完成后 emit trace 事件
**Depends On:** none
**Acceptance Criteria:**
- [ ] GraphRunner 继承或持有 EventEmitter 实例
- [ ] `run()` 方法在返回结果后 emit `trace-complete` 事件
- [ ] 事件 payload 包含：trace[], state 快照, userText, aiResponse, durationMs

---

### R-051: 异步写入 listener

**Priority:** P0
**Status:** pending
**Description:** 注册 listener 监听 trace-complete 事件，异步写入 trace_runs + trace_nodes
**Depends On:** R-043, R-044, R-050
**Acceptance Criteria:**
- [ ] listener 使用 `setImmediate` 或直接 async 调用（不 await）
- [ ] 写入 trace_runs 一条 + trace_nodes N 条（事务内）
- [ ] 写入失败仅 console.error，不 throw、不阻塞

---

### R-052: State 快照存储

**Priority:** P0
**Status:** pending
**Description:** 将当轮完整 LangGraph state 快照存入 trace_runs.stateSnapshot
**Depends On:** R-043, R-051
**Acceptance Criteria:**
- [ ] stateSnapshot 包含：textEvaluation, teachingStrategy, assembledPrompt, conversationHistory, corrections, guardVerdict
- [ ] conversationHistory 保留最近 10 轮（避免单条记录过大）
- [ ] 敏感字段（API keys 等）过滤后再存

---

### R-053: 性能验证

**Priority:** P0
**Status:** pending
**Description:** 验证异步写入不影响核心管线延迟
**Depends On:** R-050, R-051, R-052
**Acceptance Criteria:**
- [ ] 对比有/无 trace 写入时 `/test/text` 的 p50/p99 延迟
- [ ] 延迟增加 < 5ms（仅 EventEmitter emit 开销）
- [ ] DB 写入耗时记录到日志（但不阻塞响应）

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 8 | R-040 ~ R-044, R-050 ~ R-053 |
| P1 | 4 | R-045 ~ R-048 |
| P2 | 1 | R-049 |
| **Total** | **14** | R-040 ~ R-053 |

## Dependency Graph

```
R-050 (EventEmitter) ─┐
R-043 (trace_runs)  ──┼─→ R-051 (异步写入) ─→ R-052 (快照存储) ─→ R-053 (性能验证)
R-044 (trace_nodes) ──┘
                          R-045 (查询API) ─→ R-046 (历史加载)
R-041 (面板嵌入) ─→ R-042 (数据展示)
R-041 + R-044 ──────→ R-047 (瀑布图) ─→ R-048 (依赖标注) ─→ R-049 (占比汇总)
R-040 (trace面板) depends on R-041
```

---

## REQ-2: Web 前端 MVP (Expo/React Native Web)

> Generated: 2026-06-06
> Source: /devflow:breakdown — Web Frontend
> Scope: mvp/client

### R-081: 简易登录

**Priority:** P0
**Status:** done
**Description:** 用户输入昵称即可登录，无需密码或认证。登录信息持久化到 AsyncStorage，下次打开自动恢复。
**Depends On:** none
**Acceptance Criteria:**
- [x] 昵称输入框 + CTA 按钮，输入为空时按钮禁用
- [x] 登录后昵称存入 AsyncStorage，下次启动自动恢复
- [x] 已登录用户直接跳转首页

### R-082: 场景选择页

**Priority:** P0
**Status:** done
**Description:** 网格展示所有学习场景，每个场景显示名称、描述、难度等级。点击场景后创建会话进入对话页。
**Depends On:** R-081
**Acceptance Criteria:**
- [x] 场景卡片网格布局（3 列自适应）
- [x] 每个卡片显示场景名、描述（2 行截断）、CEFR 等级
- [x] 点击后调用 POST /test/session 创建会话，跳转对话页
- [x] Loading/Error 状态展示

### R-083: 实时语音对话页

**Priority:** P0
**Status:** done
**Description:** 核心语音对话页面。WebSocket 连接、音频采集与播放、聊天 UI、麦克风按钮、打断功能。
**Depends On:** R-082
**Acceptance Criteria:**
- [x] WebSocket 连接管理（自动重连、心跳）
- [x] 麦克风按钮 4 种状态：就绪(蓝)、录音(红+脉冲)、处理(黄)、播放(蓝)
- [x] 聊天气泡：用户(蓝底右对齐)、AI(灰底左对齐)、临时消息(斜体半透明)
- [x] 打断按钮：仅在 AI 播放时显示
- [x] 连接状态指示器
- [x] 页面卸载时清理 WebSocket + 音频资源

### R-084: 会话报告页

**Priority:** P0
**Status:** done
**Description:** 对话结束后的学习总结。展示纠正总数、语法错误数、错误类型分布图、纠错详情列表、改进建议。
**Depends On:** R-083
**Acceptance Criteria:**
- [x] 统计卡片（纠正总数、语法错误数）
- [x] 错误类型分布水平柱状图（4 种类型颜色编码）
- [x] 纠错详情列表（原文→修正+中文解释）
- [x] 基于错误数量的 AI 改进建议
- [x] "返回首页" + "再来一轮" 按钮

### R-085: 学习进度页

**Priority:** P1
**Status:** done
**Description:** 学习历史、统计数据、CEFR 进阶可视化。MVP 阶段展示占位状态，待后端数据接口就绪后接入。
**Depends On:** R-081
**Acceptance Criteria:**
- [x] 空数据占位状态（图标 + 引导文案 + CTA 按钮）
- [x] StatsCard 组件（图标 + 数值 + 标签）
- [x] CEFRProgressBar 组件（A1-C2 等级进度条）

### R-086: 个人设置页

**Priority:** P1
**Status:** done
**Description:** 昵称修改、CEFR 等级选择、深色/浅色模式切换、退出登录。
**Depends On:** R-081
**Acceptance Criteria:**
- [x] 昵称编辑 + 保存
- [x] CEFR 等级选择器（A1-C2）
- [x] 深色/浅色模式开关
- [x] 退出登录（Alert 确认）

### R-087: 深色模式

**Priority:** P1
**Status:** done
**Description:** 全应用支持深色/浅色模式，跟随系统 Theme 自动切换，也可手动切换。所有组件颜色从 ThemeContext 动态获取。
**Depends On:** none
**Acceptance Criteria:**
- [x] lightTheme + darkTheme 完整双主题定义
- [x] 系统 Scheme 自动检测
- [x] 手动切换开关
- [x] 所有 14 个语义颜色、6 级排版、8 级间距均通过 Context 获取

### R-088: 设计系统 (Design Tokens)

**Priority:** P0
**Status:** done
**Description:** 统一的设计 Token 体系。14 色语义色板、6 级排版（heading1~small）、8 级间距（4px 基数）、圆角、阴影。
**Depends On:** none
**Acceptance Criteria:**
- [x] ThemeColors 接口：primary/accent/success/warning/error/background/surface/text/border 等
- [x] Typography 接口：6 级字号 + 行高 + 字重
- [x] Spacing 接口：8 级（4px 基数）
- [x] borderRadius + shadow 常量

### R-089: WebSocket 通信服务

**Priority:** P0
**Status:** done
**Description:** 封装 WebSocket 连接，支持类型化消息分发、自动重连（指数退避，最多 5 次）、心跳保活（30s）。
**Depends On:** none
**Acceptance Criteria:**
- [x] connect(sessionId) 连接管理
- [x] on/off 类型化消息处理（Map<string, Set<handler>>）
- [x] send() 发送 ClientMessage
- [x] 断开后自动重连（1s/2s/4s/8s/16s）
- [x] 30s 间隔心跳 ping
- [x] close() 清理所有定时器

### R-090: 音频采集与播放

**Priority:** P0
**Status:** done
**Description:** Web Audio API 实现音频采集（48kHz→16kHz 重采样→Int16→base64）和 TTS 播放（base64 解码→AudioBuffer→顺序播放）。
**Depends On:** none
**Acceptance Criteria:**
- [x] AudioCapture: getUserMedia→ScriptProcessor→重采样→编码
- [x] TTSPlayback: 解码→AudioBuffer→队列顺序播放
- [x] interrupt() 中断当前播放
- [x] 状态回调（playing/ended/interrupted）

### R-091: 自适应布局

**Priority:** P2
**Status:** done
**Description:** Web 端自适应，场景网格 3 列→2 列→1 列，对话页最大宽度约束。
**Depends On:** R-082
**Acceptance Criteria:**
- [x] 场景卡片 min-width 280px 自适应
- [x] 报告页 max-width 800px 居中

### R-092: 状态反馈

**Priority:** P0
**Status:** done
**Description:** 所有异步操作（网络请求、WebSocket 连接、音频采集）都有 Loading/Error/Empty 状态展示。
**Depends On:** none
**Acceptance Criteria:**
- [x] 场景列表 Loading 指示器 + Error 提示
- [x] WebSocket 连接状态指示器（7 种状态中文标签）
- [x] 麦克风按钮状态反馈
- [x] 纠错列表空状态（"没有发现错误，很棒！"）

---

## REQ-3: 连续能力值系统 + 自适应水平测试

> Generated: 2026-06-06
> Source: /devflow:clarify → /devflow:breakdown
> Scope: mvp/server + mvp/client

### R-093: 移除手动 CEFR 选择器

**Priority:** P0
**Status:** pending
**Description:** 从首页移除 CEFR 等级手动选择 UI（A1-C2 六个按钮），用户能力等级由后端 learner_profiles 决定。
**Depends On:** none
**Acceptance Criteria:**
- [ ] 首页不再显示 CEFR 选择器行
- [ ] 用户能力等级由后端 learner_profiles 决定，非手动选择

### R-094: 新用户首次路由判断

**Priority:** P0
**Status:** pending
**Description:** 已登录用户检查是否有能力值记录，无则跳转水平测试页，有则跳转首页场景列表。
**Depends On:** R-093
**Acceptance Criteria:**
- [ ] 首次登录（无能力值）→ 进入水平测试会话
- [ ] 已有能力值 → 进入首页场景列表
- [ ] 测试完成后回写能力值，下次直接进首页

### R-095: 自适应水平测试会话引擎

**Priority:** P0
**Status:** pending
**Description:** 起始难度 B1(300分)，根据用户每轮表现动态调整后续提问难度，类似 DET 自适应机制，覆盖 A1~C1 难度区间。
**Depends On:** R-094
**Acceptance Criteria:**
- [ ] 起始难度 B1 水平（约 300 分）
- [ ] 用户表现好 → 下一轮提高难度
- [ ] 用户表现差 → 下一轮降低难度
- [ ] 覆盖 A1~C1 难度区间

### R-096: 连续能力值数据模型

**Priority:** P0
**Status:** pending
**Description:** 0-1000 整数能力值，4 个维度子分数（各 0-1000），CEFR 锚定映射。能力值由 4 维度加权计算。
**Depends On:** none
**Acceptance Criteria:**
- [ ] overallScore: 0-1000
- [ ] grammarScore / vocabularyScore / pronunciationScore / fluencyScore: 各 0-1000
- [ ] CEFR 映射：A1=100, A2=200, B1=300, B2=400, C1=500, C2=600

### R-097: 4 维度加权评估算法

**Priority:** P0
**Status:** pending
**Description:** 每轮对话后评估 4 个维度，加权计算综合分。权重：语法(30%)、词汇(25%)、发音(25%)、流利度(20%)。
**Depends On:** R-096
**Acceptance Criteria:**
- [ ] 语法维度：基于文本评估器检测的语法错误数/严重度
- [ ] 词汇维度：词汇多样性、搭配准确度
- [ ] 发音维度：基于发音评估器（Azure）的音素准确度
- [ ] 流利度维度：语速、停顿频率/时长（从音频信号计算）
- [ ] 综合分 = Σ(子分 × 权重)

### R-098: 自适应终止条件

**Priority:** P0
**Status:** pending
**Description:** 评分置信度达标（标准差 < 阈值）或达到最大轮数（20 轮）时终止测试，最少 5 轮避免过早收敛。
**Depends On:** R-097
**Acceptance Criteria:**
- [ ] 最近 N 轮评分标准差 < 阈值 → 置信度达标，终止
- [ ] 最多 20 轮，到达上限强制终止
- [ ] 最少 5 轮，避免过早收敛

### R-099: 测试结果展示页

**Priority:** P0
**Status:** pending
**Description:** 测试结束后展示综合能力值 + 4 维子分条状图 + CEFR 参考等级，提供"开始学习"按钮跳转首页。
**Depends On:** R-098
**Acceptance Criteria:**
- [ ] 综合能力值大字展示（如 "425 分"）
- [ ] 4 维分项条状图（各维度 0-1000）
- [ ] CEFR 参考等级（如 "≈ B2"）
- [ ] "开始学习" 按钮跳转首页

### R-100: 能力值持久化存储

**Priority:** P0
**Status:** pending
**Description:** 能力值写入后端 learner_profiles 表 + 前端 AsyncStorage 缓存，下次登录自动恢复。
**Depends On:** R-096, R-099
**Acceptance Criteria:**
- [ ] 测试结束后 POST 能力值到后端
- [ ] 前端 AsyncStorage 缓存能力值 + 子分
- [ ] 后端 learner_profiles JSONB 存储完整评分记录

### R-101: 重新测评入口

**Priority:** P1
**Status:** pending
**Description:** 设置页提供"重新测评"按钮，用户可主动重做水平测试，原能力值被覆盖。
**Depends On:** R-099, R-100
**Acceptance Criteria:**
- [ ] 入口按钮（如"重新评定能力"）
- [ ] 确认弹窗（"将清除当前能力值并重新测试"）
- [ ] 点击后进入水平测试流程，原能力值被覆盖

### R-102: 挑战更高难度

**Priority:** P1
**Status:** pending
**Description:** 用户可选择"挑战模式"，从当前能力值 +1 级开始测试，成功则上调，失败则保持原值。
**Depends On:** R-099, R-100
**Acceptance Criteria:**
- [ ] 入口按钮（如"挑战更高难度"）
- [ ] 挑战模式从一个高于当前能力的难度开始
- [ ] 挑战成功 → 能力值上调至新评估值
- [ ] 挑战失败 → 能力值保持原值不变

### R-103: CEFR 锚定映射工具

**Priority:** P0
**Status:** pending
**Description:** 纯工具函数，score → CEFR level 双向映射。
**Depends On:** R-096
**Acceptance Criteria:**
- [ ] scoreToCefr(425) → "B2"
- [ ] cefrToScoreRange("B2") → { min: 400, max: 499 }
- [ ] 边界处理：0-99 映射 A0（入门级）

### R-104: 自适应测试会话前端页面

**Priority:** P0
**Status:** pending
**Description:** 水平测试的专用对话 UI，复用 chat 页组件但无场景选择、无手动结束，测试结束后自动跳转结果页。
**Depends On:** R-094, R-095
**Acceptance Criteria:**
- [ ] 测试引导提示（"让我们了解你的英语水平"）
- [ ] 复用 ChatBubble / MicButton / ConnectionStatus 组件
- [ ] 进度指示器（如 "第 8/20 轮"）
- [ ] 测试结束后自动跳转结果展示页

---

*Tracked by DevFlow. Do not edit manually.*
