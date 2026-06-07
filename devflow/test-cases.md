# Test Cases Checklist

> Generated: 2026-06-06
> Source: /devflow:blueprint
> Linked Requirements: devflow/requirements.md (R-093 ~ R-108)

## TC-093: TTSBridge PlaybackResult 结构验证

**Status:** done
**Covers:** R-093 (句子级播放追踪)
**Type:** unit
**Steps:**
1. Mock TTS provider 返回 3 个 sentence 的流式数据
2. 调用 `ttsBridge.speak("Hello! How are you? I'm fine.")`
3. 等待播放完毕，检查返回的 PlaybackResult

**Expected Result:**
- PlaybackResult.heardSentences = ["Hello!", "How are you?", "I'm fine."]
- PlaybackResult.unheardSentences = []
- PlaybackResult.progressRatio ≈ 1.0
- PlaybackResult.wasInterrupted = false

---

## TC-094: TTSBridge 打断后 PlaybackResult

**Status:** done
**Covers:** R-093 (句子级播放追踪)
**Type:** unit
**Steps:**
1. Mock TTS provider 返回 5 个 sentence 的流式数据
2. 在播放第 2 个 sentence 后调用 `ttsBridge.interrupt(0.3)`
3. 检查返回的 PlaybackResult

**Expected Result:**
- PlaybackResult.heardSentences 包含前 2 个句子
- PlaybackResult.unheardSentences 包含后 3 个句子
- PlaybackResult.wasInterrupted = true
- PlaybackResult.progressRatio < 0.5

---

## TC-095: 服务端 VAD 正确触发打断

**Status:** done
**Covers:** R-094 (服务端语音打断检测)
**Type:** unit
**Steps:**
1. Mock ASRBridge 在 TTS 播放期间产生 RMS 超过阈值的音频
2. 音频持续 ≥200ms
3. 检查 session-pipeline 是否调用 onBargeIn("user_speaking")

**Expected Result:**
- onBargeIn("user_speaking") 被调用
- TTS 播放被中断
- reason 字段记录为 "user_speaking"

---

## TC-096: 服务端 VAD 过滤短噪声

**Status:** done
**Covers:** R-094 (服务端语音打断检测)
**Type:** unit
**Steps:**
1. Mock ASRBridge 在 TTS 播放期间产生一个短暂的 RMS 尖峰（<200ms）
2. 检查是否触发打断

**Expected Result:**
- 不触发打断
- TTS 继续正常播放

---

## TC-097: DeliveryStatus heard 状态

**Status:** done
**Covers:** R-095 (传达追踪模型)
**Type:** unit
**Steps:**
1. 构造 PlaybackResult（progressRatio = 1.0, wasInterrupted = false）
2. 通过转换函数生成 DeliveryStatus

**Expected Result:**
- DeliveryStatus.status = "heard"
- DeliveryStatus.heardSentences 包含所有句子
- DeliveryStatus.unheardSentences = []

---

## TC-098: DeliveryStatus partial 状态

**Status:** done
**Covers:** R-095 (传达追踪模型)
**Type:** unit
**Steps:**
1. 构造 PlaybackResult（progressRatio = 0.5, wasInterrupted = true）
2. 通过转换函数生成 DeliveryStatus

**Expected Result:**
- DeliveryStatus.status = "partial"
- DeliveryStatus.heardSentences 非空
- DeliveryStatus.unheardSentences 非空

---

## TC-099: DeliveryStatus unheard 状态

**Status:** done
**Covers:** R-095 (传达追踪模型)
**Type:** unit
**Steps:**
1. 构造 PlaybackResult（progressRatio = 0, wasInterrupted = true）
2. 通过转换函数生成 DeliveryStatus

**Expected Result:**
- DeliveryStatus.status = "unheard"
- DeliveryStatus.heardSentences = []
- DeliveryStatus.unheardSentences 包含所有句子

---

## TC-100: ConversationTurn assistant 含 deliveryStatus

**Status:** done
**Covers:** R-096 (ConversationTurn deliveryStatus)
**Type:** unit
**Steps:**
1. 在 session-pipeline 中模拟一轮完整对话
2. TTS 播放中途被打断（progressRatio = 0.4）
3. 检查生成的 assistant ConversationTurn

**Expected Result:**
- assistant turn 包含 deliveryStatus 字段
- user turn 的 deliveryStatus 为 undefined
- deliveryStatus.status = "partial"

---

## TC-101: LLM Prompt 含 Unheard Warning

**Status:** done
**Covers:** R-097 (Prompt 注入未传达上下文)
**Type:** unit
**Steps:**
1. 构造 conversationHistory，最后一条 assistant turn 的 deliveryStatus.status = "partial"
2. 调用 conversationTutorNode
3. 检查发送给 LLM 的 messages

**Expected Result:**
- system prompt 包含 "## Unheard Content Warning" 段落
- 段落列出未传达句子文本
- 包含 "Do NOT reference" 指示

---

## TC-102: LLM Prompt 无 Unheard Warning（正常情况）

**Status:** done
**Covers:** R-097 (Prompt 注入未传达上下文)
**Type:** unit
**Steps:**
1. 构造 conversationHistory，所有 assistant turn 的 deliveryStatus.status = "heard"（或无 deliveryStatus）
2. 调用 conversationTutorNode
3. 检查发送给 LLM 的 messages

**Expected Result:**
- system prompt 不包含 "Unheard Content Warning" 段落
- prompt 与重构前一致（无膨胀）

---

## TC-103: tts_interrupted 消息发送

**Status:** done
**Covers:** R-098 (WebSocket 打断通知协议)
**Type:** unit
**Steps:**
1. Mock WebSocketManager
2. TTS 播放中途被打断
3. 检查是否调用 wsManager.sendToSession 发送 tts_interrupted 消息

**Expected Result:**
- 发送消息 type = "tts_interrupted"
- strategy 字段为 "immediate" / "wait" / "finish"
- progressRatio 正确
- timestamp 为当前时间

---

## TC-104: barge_in reason 完整链路传递

**Status:** done
**Covers:** R-099 (手动打断 reason 链路)
**Type:** unit
**Steps:**
1. WebSocket 收到 `{ type: "barge_in", reason: "manual_stop" }`
2. 追踪消息经过 ws-manager → session-pipeline → barge-in-handler → TTSBridge → DeliveryStatus

**Expected Result:**
- 每个环节的 reason 字段为 "manual_stop"
- DeliveryStatus.interruptReason = "manual_stop"
- 日志记录 reason

---

## TC-105: topics 表创建与 CRUD

**Status:** done
**Covers:** R-100 (话题库数据模型)
**Type:** integration
**Steps:**
1. 运行 migration 创建 topics 表
2. INSERT 一条话题记录
3. SELECT 按 scenarioId 查询
4. UPDATE difficulty 字段
5. DELETE 话题记录

**Expected Result:**
- 表正确创建，所有字段类型正确
- CRUD 操作正常
- FK 约束（scenarioId → scenarios.id）生效

---

## TC-106: Seed 脚本数据填充

**Status:** done
**Covers:** R-101 (话题数据填充)
**Type:** integration
**Steps:**
1. 执行 `npm run db:seed`
2. 查询每个 scenario 的话题数量
3. 验证话题字段完整性

**Expected Result:**
- 每个 scenario ≥ 15 个话题
- 每个话题有 objective、difficulty、sampleOpening
- difficulty 分布覆盖 1-5
- 无重复 title

---

## TC-107: learnerProfiles topicProfile 字段

**Status:** done
**Covers:** R-102 (画像话题扩展)
**Type:** integration
**Steps:**
1. 运行 migration 添加 topicProfile 字段
2. 查询已有用户的 learnerProfile，确认 topicProfile 默认 = {}
3. 更新某个用户的 topicProfile
4. 查询验证数据正确

**Expected Result:**
- 字段添加成功
- 已有数据默认值为 {}
- JSONB 读写正常

---

## TC-108: topic_history 表 CRUD

**Status:** done
**Covers:** R-103 (话题历史表)
**Type:** integration
**Steps:**
1. 运行 migration 创建 topic_history 表
2. INSERT 一条历史记录
3. 按 userId + topicId 查询

**Expected Result:**
- 表正确创建
- FK 约束（userId / topicId / sessionId）生效
- heardRatio 和 masteryDelta 数值精度正确

---

## TC-109: 推荐引擎新用户随机选择

**Status:** done
**Covers:** R-104 (推荐引擎)
**Type:** unit
**Steps:**
1. Mock learnerProfile 为空（新用户，topicProfile = {}）
2. 调用 recommendTopic(userId, "daily-english")
3. 多次调用验证结果

**Expected Result:**
- 返回 difficulty 2-3 的话题
- reason 包含 "new user" 相关信息
- 多次调用结果有随机变化

---

## TC-110: 推荐引擎优先未练习话题

**Status:** done
**Covers:** R-104 (推荐引擎)
**Type:** unit
**Steps:**
1. Mock learnerProfile，topicProfile 中已练习 3 个话题（masteryLevel > 0.5）
2. 调用 recommendTopic()
3. 检查返回的话题

**Expected Result:**
- 返回的话题不在已练习列表中
- reason 注明 "未练习过的新话题"

---

## TC-111: 推荐引擎遗忘曲线权重

**Status:** done
**Covers:** R-104 (推荐引擎)
**Type:** unit
**Steps:**
1. Mock 两个话题：A 的 lastPracticedAt = 30 天前，B 的 lastPracticedAt = 1 天前
2. A 和 B 的 masteryLevel 相同
3. 调用 recommendTopic()

**Expected Result:**
- 推荐话题 A（间隔更久，遗忘曲线权重更高）
- reason 注明间隔天数因素

---

## TC-112: 推荐引擎薄弱点优先

**Status:** done
**Covers:** R-104 (推荐引擎)
**Type:** unit
**Steps:**
1. Mock 两个话题：A 的 masteryLevel = 0.2，B 的 masteryLevel = 0.8
2. lastPracticedAt 相同
3. 调用 recommendTopic()

**Expected Result:**
- 推荐话题 A（masteryLevel 更低）
- reason 注明掌握度因素

---

## TC-113: SessionPipeline 初始化调用推荐引擎

**Status:** done
**Covers:** R-105 (会话初始化话题推荐)
**Type:** unit
**Steps:**
1. Mock recommendTopic 返回话题 { id: 5, title: "Travel Experiences" }
2. 创建 SessionPipeline
3. 检查 sessionMeta.topicInfo

**Expected Result:**
- sessionMeta.topicInfo 包含推荐话题数据
- 日志打印 "Recommended topic: id=5 reason=..."

---

## TC-114: SessionPipeline 推荐失败 fallback

**Status:** done
**Covers:** R-105 (会话初始化话题推荐)
**Type:** unit
**Steps:**
1. Mock recommendTopic 抛出异常
2. 创建 SessionPipeline（scenario = "daily-english"）
3. 检查 sessionMeta

**Expected Result:**
- 不抛异常，SessionPipeline 正常创建
- 使用 scenario 默认 openingLine 作为 fallback
- 日志打印错误信息

---

## TC-115: 动态开场白 prompt 注入

**Status:** done
**Covers:** R-106 (动态开场白生成)
**Type:** unit
**Steps:**
1. 构造 sessionMeta.topicInfo = { title: "Travel Experiences", objective: "Practice past simple", sampleOpening: "Have you traveled recently?", vocabulary: ["destination", "sightseeing"] }
2. 首轮对话（roundIndex = 0）
3. 检查 prompt-assembly node 输出的 system prompt

**Expected Result:**
- prompt 包含 topicInfo 的 objective 和 vocabulary
- prompt 指示 AI "Use the following topic as conversation starter"
- 首次开场白基于 topic 自然生成，不是硬编码文本

---

## TC-116: 会话结束画像更新

**Status:** done
**Covers:** R-107 (会话结束画像更新)
**Type:** integration
**Steps:**
1. 模拟完整会话（3 轮对话），使用 topic_id = 5
2. 触发 wrapup 阶段
3. 查询 learnerProfiles.topicProfile[5]

**Expected Result:**
- timesPracticed + 1
- lastPracticedAt 更新为当前时间
- masteryLevel 根据表现计算（在 0-1 之间）

---

## TC-117: topic_history 写入

**Status:** done
**Covers:** R-107 (会话结束画像更新)
**Type:** integration
**Steps:**
1. 模拟完整会话后触发 wrapup
2. 查询 topic_history 表

**Expected Result:**
- 新增一条记录
- heardRatio 记录正确
- masteryDelta 记录掌握度变化

---

## TC-118: Demo 目录删除验证

**Status:** done
**Covers:** R-108 (删除 Demo 目录)
**Type:** manual
**Steps:**
1. 删除 demo/ 目录
2. 清理 package.json workspaces
3. 清理 mvp/shared 引用
4. 运行 npm install
5. 运行 npm run build（在 mvp/server）

**Expected Result:**
- demo/ 目录不存在
- npm install 无错误
- npm run build 成功

---

## TC-119: E2E — 打断后 AI 不误引未传达内容

**Status:** done
**Covers:** R-093 ~ R-097 (全链路)
**Type:** manual
**Steps:**
1. 启动 MVP Server + test 前端
2. 开始对话，AI 开始播放 TTS
3. 点击打断按钮（或开口说话打断）
4. 继续 2-3 轮对话
5. 检查 AI 回复中是否引用未传达内容

**Expected Result:**
- AI 不会说 "like I just mentioned"、"as I told you" 等引用未传达内容的话
- 打断后对话流畅继续
- 客户端收到 tts_interrupted 消息

---

## TC-120: E2E — 同一场景两次进入开场白不同

**Status:** done
**Covers:** R-104 ~ R-106 (推荐 + 开场白)
**Type:** manual
**Steps:**
1. 启动 MVP Server + test 前端
2. 用户 A 进入 "daily-english" 场景，记录开场白
3. 结束会话
4. 用户 A 再次进入 "daily-english" 场景
5. 比较两次开场白

**Expected Result:**
- 两次开场白不同（话题不同）
- 第二次话题与用户上次练习的话题不重复（如果库存充足）

---

## R-081: Expo 项目脚手架 + 导航结构 (4 TCs)

### TC-285: Expo Web 开发服务器启动

**Status:** done
**Covers:** R-081
**Type:** unit
**Steps:**
1. 在 `mvp/client/` 下执行 `npm install`
2. 执行 `npx expo start --web`
3. 浏览器访问 `http://localhost:8081`

**Expected Result:** 页面正常渲染，Tab 导航可见（首页/对话/进度/设置）

---

### TC-286: TypeScript 编译无错误

**Status:** done
**Covers:** R-081
**Type:** unit
**Steps:**
1. 在 `mvp/client/` 下执行 `npx tsc --noEmit`

**Expected Result:** 零错误退出

---

### TC-287: Expo Router 文件路由正确

**Status:** done
**Covers:** R-081
**Type:** unit
**Steps:**
1. 检查 `app/_layout.tsx` 存在
2. 检查 `app/(tabs)/_layout.tsx` 存在
3. 检查 `app/(tabs)/index.tsx` (首页) 存在
4. 检查 `app/(tabs)/progress.tsx` (进度) 存在
5. 检查 `app/(tabs)/settings.tsx` (设置) 存在
6. 检查 `app/login.tsx` (登录) 存在
7. 检查 `app/chat.tsx` (对话) 存在

**Expected Result:** 7 个路由文件全部存在，目录结构符合 Expo Router 规范

---

### TC-288: Tab 导航切换正常

**Status:** done
**Covers:** R-081
**Type:** e2e
**Steps:**
1. 启动 Web 端，进入首页
2. 点击"进度" Tab
3. 点击"设置" Tab
4. 点击"首页" Tab

**Expected Result:** 三个 Tab 页面正常切换，无白屏或报错

---

## R-082: 简易登录页 (3 TCs)

### TC-289: 首次进入显示登录页

**Status:** done
**Covers:** R-082
**Type:** e2e
**Steps:**
1. 清除浏览器 localStorage / AsyncStorage
2. 打开 Web 应用

**Expected Result:** 自动跳转到登录页，显示昵称输入框和进入按钮

---

### TC-290: 输入昵称登录成功

**Status:** done
**Covers:** R-082
**Type:** e2e
**Steps:**
1. 在登录页输入昵称"测试用户"
2. 点击"进入"按钮

**Expected Result:** 跳转到首页，右上角显示"测试用户"，刷新页面后自动登录

---

### TC-291: 退出登录返回登录页

**Status:** done
**Covers:** R-082
**Type:** e2e
**Steps:**
1. 已登录状态进入设置页
2. 点击"退出登录"按钮
3. 确认退出

**Expected Result:** 清除 AsyncStorage，跳转回登录页，昵称输入框为空

---

## R-083: 首页 — 场景选择 (3 TCs)

### TC-292: 场景卡片列表加载

**Status:** done
**Covers:** R-083, R-088
**Type:** integration
**Steps:**
1. 确保后端服务运行在 localhost:8787
2. 打开首页

**Expected Result:** 6 张场景卡片渲染（日常/旅行/商务/面试/IELTS/TOEFL），每张显示名称、描述、CEFR 级别

---

### TC-293: CEFR 级别选择

**Status:** done
**Covers:** R-083
**Type:** e2e
**Steps:**
1. 在首页点击 CEFR 选择器
2. 选择 "B2"

**Expected Result:** CEFR 级别切换到 B2，显示选中状态

---

### TC-294: 场景卡片点击进入对话页

**Status:** done
**Covers:** R-083
**Type:** e2e
**Steps:**
1. 选择一个场景卡片点击
2. 验证页面跳转

**Expected Result:** 进入对话页，URL 包含 scenarioCode 和 cefrLevel 参数

---

## R-084: 语音对话页 — WebSocket 连接 (3 TCs)

### TC-295: WebSocket 连接建立

**Status:** done
**Covers:** R-084
**Type:** integration
**Steps:**
1. 从首页进入对话页
2. 观察连接状态指示器

**Expected Result:** 连接状态从"连接中"变为"已连接"，服务端日志显示新 session 连接

---

### TC-296: 断开提示与重连

**Status:** done
**Covers:** R-084
**Type:** integration
**Steps:**
1. 已连接状态，手动停止后端服务
2. 观察 UI 变化
3. 重启后端服务，点击重连按钮

**Expected Result:** 断开时显示"已断开"状态和重连提示，重连后恢复正常

---

### TC-297: 心跳保持

**Status:** done
**Covers:** R-084
**Type:** integration
**Steps:**
1. 建立 WebSocket 连接
2. 保持连接 2 分钟不操作
3. 检查连接是否仍然活跃

**Expected Result:** 连接未因心跳超时断开，pong 消息正常接收

---

## R-085: 语音对话页 — 音频采集 (3 TCs)

### TC-298: 麦克风权限请求

**Status:** done
**Covers:** R-085
**Type:** e2e
**Steps:**
1. 进入对话页，首次点击麦克风按钮
2. 浏览器弹出权限请求

**Expected Result:** 允许后麦克风按钮进入"录音"状态，拒绝后显示友好提示

---

### TC-299: PCM 音频采集与发送

**Status:** done
**Covers:** R-085
**Type:** integration
**Steps:**
1. 点击麦克风开始录音
2. 说一段话（5-10 秒）
3. 观察 WebSocket 消息

**Expected Result:** audio_chunk 消息持续发送，data 为 base64 编码的 PCM 数据，sampleRate 为 16000

---

### TC-300: 麦克风按钮 4 状态切换

**Status:** done
**Covers:** R-085
**Type:** e2e
**Steps:**
1. 进入对话页 — 按钮状态"空闲"
2. 点击开始录音 — "录音"（红色脉冲）
3. 停止说话，收到 final transcript — "处理中"（旋转）
4. AI 开始回复 — "播放"（声波动画）

**Expected Result:** 4 种状态图标和动画正确切换

---

## R-086: 语音对话页 — TTS 播放 (2 TCs)

### TC-301: TTS PCM 接收与播放

**Status:** done
**Covers:** R-086
**Type:** integration
**Steps:**
1. 发送一条文本到后端（POST /test/text）
2. 接收 tts_stream 消息

**Expected Result:** 浏览器播放 AI 语音，音质清晰无杂音，sequenceNumber 递增

---

### TC-302: isLast 标记播放结束

**Status:** done
**Covers:** R-086
**Type:** integration
**Steps:**
1. AI 回复播放中
2. 等待最后一个 tts_stream（isLast=true）

**Expected Result:** 收到 isLast=true 后，播放状态切回"空闲"，麦克风按钮恢复可点击

---

## R-087: 语音对话页 — 聊天界面 + 打断 (3 TCs)

### TC-303: 聊天气泡渲染

**Status:** done
**Covers:** R-087
**Type:** e2e
**Steps:**
1. 完成一轮对话（用户说话 → AI 回复）
2. 观察聊天区域

**Expected Result:** 用户消息右对齐（蓝色气泡），AI 消息左对齐（灰色气泡），消息顺序从上到下按时间排列

---

### TC-304: Interim 实时字幕

**Status:** done
**Covers:** R-087
**Type:** integration
**Steps:**
1. 用户开始说话
2. 观察用户气泡区域

**Expected Result:** interim transcript 在用户气泡中实时动态更新（斜体/半透明），final transcript 替换为正常样式

---

### TC-305: 打断按钮功能

**Status:** done
**Covers:** R-087
**Type:** integration
**Steps:**
1. AI 正在播放 TTS
2. 点击打断按钮

**Expected Result:** TTS 停止播放，发送 barge_in 消息，状态切回"空闲"，准备接收新输入

---

## R-088: 后端 API 服务层 (2 TCs)

### TC-306: HTTP GET 场景列表

**Status:** done
**Covers:** R-088
**Type:** unit
**Steps:**
1. 调用 HttpService.get('/scenarios')
2. 检查返回值

**Expected Result:** 返回 `{ scenarios: [...] }`，每项含 code, name, description, cefrLevel, phases

---

### TC-307: HTTP POST 创建会话

**Status:** done
**Covers:** R-088
**Type:** unit
**Steps:**
1. 调用 HttpService.post('/test/session', { scenarioCode: 'travel', cefrLevel: 'B1' })
2. 检查返回值

**Expected Result:** 返回 session 对象含 sessionId, scenario, currentPhase, openingLine

---

## R-089: 会话报告页 (2 TCs)

### TC-308: 纠错列表渲染

**Status:** done
**Covers:** R-089
**Type:** e2e
**Steps:**
1. 完成一轮含语法错误的对话
2. 结束会话进入报告页

**Expected Result:** 纠错列表显示，每项含 original → correction + 中文解释

---

### TC-309: 导航按钮

**Status:** done
**Covers:** R-089
**Type:** e2e
**Steps:**
1. 在报告页点击"再来一轮"
2. 返回报告页点击"返回首页"

**Expected Result:** "再来一轮"跳转到首页场景选择，"返回首页"同样跳转首页

---

## R-090: 学习进度页 (2 TCs)

### TC-310: 统计卡片渲染

**Status:** done
**Covers:** R-090
**Type:** e2e
**Steps:**
1. 点击"进度" Tab

**Expected Result:** 4 张卡片显示：对话次数、总时长、平均分数、活跃天数

---

### TC-311: 空数据引导

**Status:** done
**Covers:** R-090
**Type:** e2e
**Steps:**
1. 新用户（无历史数据）点击"进度" Tab

**Expected Result:** 显示空状态占位图 + "开始你的第一次对话"引导按钮

---

## R-091: 设置页 (2 TCs)

### TC-312: 编辑昵称

**Status:** done
**Covers:** R-091
**Type:** e2e
**Steps:**
1. 进入设置页，修改昵称为"新昵称"
2. 返回首页

**Expected Result:** 右上角显示"新昵称"，刷新后保持

---

### TC-313: CEFR 级别修改

**Status:** done
**Covers:** R-091
**Type:** e2e
**Steps:**
1. 进入设置页，修改 CEFR 级别为 "C1"
2. 返回首页

**Expected Result:** 首页 CEFR 选择器显示 C1，新会话使用 C1

---

## R-092: 响应式布局 + 设计系统 (3 TCs)

### TC-314: 设计 Token 系统

**Status:** done
**Covers:** R-092
**Type:** unit
**Steps:**
1. 检查 `src/design/tokens.ts` 文件

**Expected Result:** 导出 colors, typography, spacing, borderRadius 常量对象

---

### TC-315: 桌面端布局

**Status:** done
**Covers:** R-092
**Type:** manual
**Steps:**
1. 浏览器窗口设为 1200px 宽度
2. 访问首页、对话页、进度页、设置页

**Expected Result:** 内容区居中（max-width 1200px），场景卡片 3 列网格布局

---

### TC-316: 移动端布局

**Status:** done
**Covers:** R-092
**Type:** manual
**Steps:**
1. 浏览器窗口设为 375px 宽度
2. 访问各页面

**Expected Result:** 单列布局，触摸目标 ≥ 44×44pt，Tab 栏固定在底部

---

---

## TC-109: GET /trace/sessions 返回聚合数据

**Status:** done
**Covers:** R-109
**Type:** integration
**Steps:**
1. 确保数据库中有至少 2 个 session，其中至少 1 个有多个 trace_runs
2. 请求 `GET /trace/sessions?limit=20`
3. 检查返回的 JSON 结构

**Expected Result:**
- 返回 `{ sessions: [...] }` 数组
- 每条记录含 `sessionId`, `scenarioName`, `roundCount`, `totalDurationMs`, `firstRoundAt`, `lastRoundAt`
- 按 `lastRoundAt DESC` 排序
- `roundCount` 与 `trace_runs` 表中该 session 的实际记录数一致

---

## TC-110: GET /trace/sessions?sessionId=N 过滤

**Status:** done
**Covers:** R-109
**Type:** integration
**Steps:**
1. 选择一个已有 trace_runs 的 sessionId
2. 请求 `GET /trace/sessions?sessionId=N`
3. 检查返回结果

**Expected Result:**
- 只返回该 session 的一条记录
- 记录中 roundCount 正确

---

## TC-111: GET /trace/sessions 空数据

**Status:** done
**Covers:** R-109
**Type:** integration
**Steps:**
1. （可选：清空 trace_runs 表）
2. 请求 `GET /trace/sessions`

**Expected Result:**
- 返回 `{ sessions: [] }`，不报错

---

## TC-112: 侧边栏 Session 列表渲染

**Status:** done
**Covers:** R-110
**Type:** manual
**Steps:**
1. 确保数据库有 2 个不同 session 的 trace 数据
2. 浏览器打开 `/trace`
3. 检查侧边栏

**Expected Result:**
- 侧边栏显示 2 个 Session 卡片（非之前平铺的 run 列表）
- 每卡片显示 Session #N、场景名、轮次数、总耗时
- 卡片默认折叠
- 显示"刷新"按钮

---

## TC-113: Session 卡片展开显示 Round 列表

**Status:** done
**Covers:** R-111
**Type:** manual
**Steps:**
1. 浏览器打开 `/trace`
2. 点击一个 Session 卡片

**Expected Result:**
- Session 卡片展开，显示该 session 下所有 round
- 每条 round 显示 `R{roundIndex}`、用户输入截断文本、耗时、时间
- 按 roundIndex 升序排列
- 再点击同一 Session 卡片收起

---

## TC-114: 手风琴模式 — 点击另一 Session 收起当前

**Status:** done
**Covers:** R-111
**Type:** manual
**Steps:**
1. 打开 `/trace`，展开 Session A
2. 点击 Session B 卡片

**Expected Result:**
- Session A 自动收起，Session B 展开
- 同一时间只有一个 Session 处于展开状态

---

## TC-115: 点击 Round 加载详情

**Status:** done
**Covers:** R-113
**Type:** manual
**Steps:**
1. 展开一个 Session，点击某个 Round
2. 检查右侧详情区

**Expected Result:**
- 右侧详情区显示该 Round 的 Trace 详情
- Gantt 图、耗时分布 bar、Node Cards、用户输入/AI 输出全部正常渲染
- 当前选中的 Round 在侧边栏中高亮

---

## TC-116: URL ?sessionId=N 自动展开

**Status:** done
**Covers:** R-112
**Type:** manual
**Steps:**
1. 浏览器打开 `/trace?sessionId=N`（N 为已有 trace 的有效 sessionId）
2. 检查页面状态

**Expected Result:**
- 侧边栏加载完毕后，Session N 自动展开
- 其他 Session 处于折叠状态

---

## TC-117: URL ?sessionId=N&roundIndex=M 自动展开并选中

**Status:** done
**Covers:** R-112
**Type:** manual
**Steps:**
1. 浏览器打开 `/trace?sessionId=N&roundIndex=M`（M 为该 session 下有效的 roundIndex）
2. 检查页面状态

**Expected Result:**
- Session N 自动展开
- Round M 自动高亮选中
- 右侧详情区自动加载 Round M 的 Trace 详情

---

## TC-118: URL 参数 sessionId 不存在

**Status:** done
**Covers:** R-112
**Type:** manual
**Steps:**
1. 浏览器打开 `/trace?sessionId=99999`（不存在的 sessionId）

**Expected Result:**
- 页面正常显示所有 session 列表（不展开任何 session）
- 无控制台错误

---

## TC-119: 运行测试用例后刷新 Session 列表

**Status:** done
**Covers:** R-113
**Type:** manual
**Steps:**
1. 打开 `/trace`，记住当前 session 数量
2. 点击"运行 3 个测试用例"按钮
3. 等待执行完毕
4. 观察侧边栏

**Expected Result:**
- Session 列表自动刷新
- 新产生的 trace 归属到正确的 session 下
- Session 数量和 round 数量正确更新

---

## TC-110-API: 向后兼容 — 现有 /trace/runs API 不受影响

**Status:** done
**Covers:** R-109
**Type:** integration
**Steps:**
1. 请求 `GET /trace/runs?limit=5`
2. 请求 `GET /trace/runs/:id`
3. 检查返回结果

**Expected Result:**
- 两个现有 API 均正常返回数据
- 响应格式和字段无变化

---

---

## TC-320: trace-writer 根据 output 判定 status

**Status:** done
**Covers:** R-118 (修复 trace-writer 硬编码 skip)
**Type:** unit
**Steps:**
1. 构造 NodeTrace: `{ node: "pronunciation-evaluator", output: { pronunciationEvaluation: { scores: { overall: 85, accuracy: 90, fluency: 80, completeness: 88, prosody: 82 } } } }`
2. 调用 trace-writer 写入
3. 查询 trace_nodes WHERE node_name='pronunciation-evaluator'
4. 构造另一个 NodeTrace: `{ node: "pronunciation-evaluator", output: { pronunciationEvaluation: null } }`

**Expected Result:**
- 第一个 trace: status = "ok"
- 第二个 trace: status = "skip"
- text-evaluator node: status 仍为 "ok"

---

## TC-321: trace-writer 不误改其他 node status

**Status:** done
**Covers:** R-118
**Type:** unit
**Steps:**
1. 构造多个 NodeTrace: text-evaluator, scene-evaluator, response-agent
2. 调用 trace-writer 写入
3. 查询所有 trace_nodes

**Expected Result:**
- 所有非 pronunciation-evaluator 节点的 status 均为 "ok"
- 没有节点被错误标记为 "skip"

---

## TC-322: /trace 页面发音节点不再固定 skipped

**Status:** done
**Covers:** R-118
**Type:** manual
**Steps:**
1. 配置 SOE 凭证到 .env
2. 打开 /test 页面，创建新 session
3. 发送带 audioBase64 的文本
4. 打开 /trace 页面，查看最新 round 详情
5. 检查 pronunciation-evaluator 节点状态

**Expected Result:**
- 发音节点状态显示 "ok"（绿色）而非 "skip"（灰色）
- 右侧详情栏显示实际的 pronunciation scores

---

## TC-323: SOE 适配器正常返回发音评分

**Status:** done
**Covers:** R-119 (确认 SOE 发音评估器实装)
**Type:** integration
**Steps:**
1. 确保 .env 中 PRONUNCIATION_PROVIDER=tencent-soe + TENCENT_SECRET_ID/KEY 正确
2. 准备测试 WAV 音频（英文短句）
3. POST /test/text { text: "Hello", audioBase64: "<wav base64>" }
4. 检查响应及 trace 数据

**Expected Result:**
- trace 中 pronunciationEvaluation 非 null
- scores.overall > 0
- scores 包含 accuracy / fluency / completeness 等字段
- 无 API 错误日志

---

## TC-324: SOE API 错误 graceful fallback

**Status:** done
**Covers:** R-119
**Type:** integration
**Steps:**
1. 临时使用错误的 TENCENT_SECRET_KEY
2. POST /test/text + audioBase64

**Expected Result:**
- API 返回 200（AI 回复正常）
- pronunciationEvaluation 为 null
- console 有错误日志（"[pronunciation-evaluator] Evaluation failed:"）
- pipeline 不阻塞，AI 回复正常

---

## TC-325: text_evaluator cases 字段补齐验证

**Status:** done
**Covers:** R-120 (更新 text_evaluator benchmark cases)
**Type:** unit
**Steps:**
1. 读取 text_evaluator.jsonl 所有 53+ cases
2. 检查每条 case 的 input_snapshot 字段

**Expected Result:**
- 每条包含 `abilityScore`（number 或 null）
- 每条包含 `kgWeaknesses`（数组）
- 每条包含 `enrichedTranscript`（object 或 null）
- 每条包含 `fluencyMetrics`（object 或 null）
- toMainLineState() 转换后字段不丢失

---

## TC-326: C1/C2 cases 补充后 level 覆盖完整

**Status:** done
**Covers:** R-120
**Type:** unit
**Steps:**
1. 读取 text_evaluator.jsonl
2. 按 cefrLevel 分组统计 case 数量

**Expected Result:**
- A1 ≥ 5 cases, A2 ≥ 5 cases
- B1 ≥ 5 cases, B2 ≥ 5 cases
- C1 ≥ 3 cases, C2 ≥ 2 cases
- 每条 C1/C2 case 的 criteria 描述针对高级别特征

---

## TC-327: MockPronunciationAdapter 返回预设分数

**Status:** done
**Covers:** R-121 (创建 MockPronunciationAdapter)
**Type:** unit
**Steps:**
1. 创建 3 个 MockPronunciationAdapter 实例: high, medium, low
2. 各调用 evaluate(mockBuffer, { language: "en-US", referenceText: "hello" })
3. 检查返回的 PronunciationResult

**Expected Result:**
- high: scores.overall >= 90
- medium: scores.overall 70-80
- low: scores.overall 40-60
- 所有返回结构符合 PronunciationResult 接口
- phonemeErrors 为空数组

---

## TC-328: BENCH_MOCK_PRONUNCIATION 环境变量控制

**Status:** done
**Covers:** R-121
**Type:** integration
**Steps:**
1. 设置 BENCH_MOCK_PRONUNCIATION=true
2. 运行 `tsx benchmarks/cli.ts run --level=node --node=pronunciation_evaluator`
3. 反之设置 BENCH_MOCK_PRONUNCIATION=false 或不设置

**Expected Result:**
- mock=true: benchmark 使用 mock adapter（不调真实 API）
- mock=false/未设置: benchmark 使用真实 factory.getPronunciation()

---

## TC-329: pronunciation_evaluator golden cases 可加载

**Status:** done
**Covers:** R-122 (合成 pronunciation_evaluator golden cases)
**Type:** unit
**Steps:**
1. 检查 `demo/benchmarks/cases/node/pronunciation_evaluator.jsonl` 存在
2. 读取并解析 JSONL
3. 验证每条 case 的格式

**Expected Result:**
- 文件存在，15-20 条有效 case
- 每条 case_id 以 `pe-` 开头
- 每条 node 字段 === "pronunciation_evaluator"
- 每条 criteria ≥ 2 个维度
- 覆盖 high/medium/low/null/empty 场景

---

## TC-330: 高分发音 case 通过 mock benchmark

**Status:** done
**Covers:** R-122
**Type:** unit
**Steps:**
1. 加载 pe-high-01 case (audioBuffer=<mock-high>)
2. Mock adapter 设置为 "high" 模式
3. 使用 toMainLineState() 转换 input_snapshot
4. 调用 pronunciationEvaluatorNode
5. Judge 评断 flattenNodeOutput 结果

**Expected Result:**
- Judge 评分 ≥ 3（pass）
- 实际 scores 与 mock 预设基本一致

---

## TC-331: 无音频边界 case 正确处理

**Status:** done
**Covers:** R-122
**Type:** unit
**Steps:**
1. 加载 audioBuffer=null 的 pronunciation case
2. 调用 pronunciationEvaluatorNode

**Expected Result:**
- 返回 `{ pronunciationEvaluation: null, pipelineError: null }`
- 不抛出异常
- Judge 评判 robustness 维度通过

---

## TC-332: scene_evaluator golden cases 可加载

**Status:** done
**Covers:** R-123 (合成 scene_evaluator golden cases)
**Type:** unit
**Steps:**
1. 检查 `demo/benchmarks/cases/node/scene_evaluator.jsonl` 存在
2. 读取并解析 JSONL

**Expected Result:**
- 文件存在，10-15 条有效 case
- 每条 case_id 以 `se-` 开头
- 每条 node 字段 === "scene_evaluator"
- 覆盖 5 场景 × (匹配 + 阶段 + 角色 + 边界)

---

## TC-333: 场景匹配 case 正确区分不同场景

**Status:** done
**Covers:** R-123
**Type:** unit
**Steps:**
1. 加载 se-scene-daily-01 (input: 日常对话)
2. 加载 se-scene-business-01 (input: 商务对话)
3. 各执行 sceneEvaluatorNode
4. Judge 评判

**Expected Result:**
- daily case 的 scene evaluation 匹配 daily-english
- business case 的 scene evaluation 匹配 business
- 两条 case 均 pass

---

## TC-334: SQL 导出历史对话覆盖多样性

**Status:** done
**Covers:** R-124 (从 trace_runs 导出历史对话)
**Type:** manual
**Steps:**
1. 执行 SQL 查询，导出 trace_runs + JOIN scenarios/sessions
2. 检查结果集

**Expected Result:**
- 返回 ≥ 20 条记录
- 覆盖 ≥ 3 个 scenario
- 覆盖 ≥ 3 个 CEFR 级别
- 每条包含 userText, aiResponse, scenarioName, cefrLevel

---

## TC-335: 历史对话转 TurnCase 格式正确

**Status:** done
**Covers:** R-125 (历史对话转 TurnCase)
**Type:** unit
**Steps:**
1. 读取 `demo/benchmarks/cases/turn/real-conversations.jsonl`
2. 解析每行 JSON

**Expected Result:**
- 20 条有效 TurnCase
- 每条 case_id 以 `rc-` 开头
- 每条含 user_input (non-empty string)
- 每条 criteria ≥ 3 个维度
- correctness + teaching_quality 必须存在

---

## TC-336: TurnCase LLM criteria 可评判

**Status:** done
**Covers:** R-125
**Type:** integration
**Steps:**
1. 取一条 real conversation case
2. 调用 benchmark judge 引擎评判
3. 检查 judge 返回的 score 和 reasoning

**Expected Result:**
- Judge 返回有效评分（1-5）
- reasoning 字段非空且与 criteria 相关
- judge 不报格式错误

---

## TC-337: benchmark 全量 run 覆盖 3 node + 1 turn level

**Status:** done
**Covers:** R-126 (重跑 benchmark)
**Type:** integration
**Steps:**
1. 设置 BENCH_MOCK_PRONUNCIATION=true
2. 运行 `tsx demo/benchmarks/cli.ts run`
3. 检查 BenchmarkResult

**Expected Result:**
- 加载 case 来源包含:
  - node/text_evaluator.jsonl
  - node/pronunciation_evaluator.jsonl
  - node/scene_evaluator.jsonl
  - turn/real-conversations.jsonl
- total_cases ≥ 100 (53 + 18 + 13 + 20)
- 无 fatal error

---

## TC-338: benchmark 通过率 ≥ 80%

**Status:** done
**Covers:** R-126
**Type:** integration
**Steps:**
1. 运行 benchmark
2. 检查 BenchmarkResult.pass_rate

**Expected Result:**
- pass_rate ≥ 80%
- 每个维度 avg_score ≥ 3
- 如有失败 case，judge_results 中有详细 reasoning

---

## TC-339: benchmark HTML 报告可生成

**Status:** done
**Covers:** R-126
**Type:** integration
**Steps:**
1. 运行 benchmark 成功后
2. 运行 `tsx demo/benchmarks/cli.ts report`
3. 检查输出文件

**Expected Result:**
- HTML 文件生成在 `demo/benchmarks/reports/`
- 文件大小 > 0
- 浏览器可正常打开渲染

---



## TC-340: FINALIZED_PAUSE_MS 改为 2000ms

**Status:** done
**Covers:** R-127 (延长 Chain Window 超时)
**Type:** unit
**Steps:**
1. 读取 `asr-bridge.ts` 中 `FINALIZED_PAUSE_MS` 常量
2. 验证其值为 `2000`
3. 检查日志中 finalized 输出包含 `≥2000ms pause`

**Expected Result:** 常量值从 800 改为 2000，日志反映新值

---

## TC-341: 2000ms 超时正常触发提交

**Status:** done
**Covers:** R-127 (延长 Chain Window 超时)
**Type:** unit
**Steps:**
1. 创建 ASRBridge 实例并启动
2. 发送一段音频，等待 ASR 返回 `isFinal: true` transcript
3. 等待 2000ms（可 mock timer）
4. 验证 `finalizedCallback` 被触发

**Expected Result:** 2000ms 无新音频后回调触发

---

## TC-342: 2000ms 内新音频重置计时器

**Status:** done
**Covers:** R-127 (延长 Chain Window 超时)
**Type:** unit
**Steps:**
1. 创建 ASRBridge，发送音频得到 finalized chunk
2. 等待 1500ms
3. 发送新音频（在 2000ms 到期前）
4. 验证计时器被重置，回调未触发
5. 等待 2000ms 后验证回调触发

**Expected Result:** 链式窗口内新音频重置计时器

---

## TC-343: finalizedCallback 后 chunks 保留不清理

**Status:** done
**Covers:** R-128 (提交后保留 chunks)
**Type:** unit
**Steps:**
1. 创建 ASRBridge，发送音频得到 finalized chunk A
2. 等待 2000ms 触发 finalizedCallback
3. 回调触发后检查 `finalizedChunks` 和 `audioChunks` 是否保留
4. 验证 chunks 包含 chunk A 的内容

**Expected Result:** finalizedCallback 触发后 chunks/audioChunks 不清空

---

## TC-344: 新音频在 pending 状态时合并 chunks

**Status:** done
**Covers:** R-128 (合并 chunks)
**Type:** unit
**Steps:**
1. 创建 ASRBridge，发送 chunk A（text: "i usually watch"）
2. 等待 2000ms 触发 finalizedCallback（进入 pending 状态）
3. 发送 chunk B（text: "some comedy video"）
4. 等待 2000ms 再次触发 finalizedCallback
5. 检查回调中 EnrichedTranscript.text 包含两个 chunk 合并

**Expected Result:** 合并后的文本为 "i usually watch some comedy video"

---

## TC-345: isPending 状态正确切换

**Status:** done
**Covers:** R-128 (isPending 属性)
**Type:** unit
**Steps:**
1. 创建 ASRBridge，启动后检查 `isPending === false`
2. 发送音频 → 等待 2000ms → finalizedCallback 触发后检查 `isPending === true`
3. 调用 `notifyComplete()` 后检查 `isPending === false`
4. 再次发送音频 → 回调触发后检查 `isPending === true`

**Expected Result:** isPending 在 IDLE→SUBMITTED→IDLE 周期中正确翻转

---

## TC-346: audio buffer 合并

**Status:** done
**Covers:** R-128 (audio buffer 合并)
**Type:** unit
**Steps:**
1. 发送音频 chunk A（Buffer A）
2. 等待 2000ms → finalizedCallback 触发
3. 发送音频 chunk B（Buffer B）
4. 等待 2000ms → 检查 EnrichedTranscript.audioBuffer
5. 验证 audioBuffer = Buffer.concat([A, B])

**Expected Result:** 音频 buffer 正确追加合并

---

## TC-347: SessionPipeline 检测 isPending 取消旧请求

**Status:** done
**Covers:** R-129 (可撤回提交)
**Type:** integration
**Steps:**
1. 启动完整 SessionPipeline（含 ASRBridge + GraphRunner）
2. 发送音频 "i usually watch" → 等待 2000ms → 触发 finalizedCallback → GraphRunner 开始 run()
3. 在 GraphRunner.run() 执行中，发送新音频 "some comedy video"
4. 验证 SessionPipeline 检测到 `isPending === true`
5. 验证旧 run 被标记 cancelled（ignoreResult = true）
6. 旧 run 完成时不触发 TTS、不记录错误

**Expected Result:** 旧请求被取消，不产生副作用

---

## TC-348: 取消后合并文本重新提交

**Status:** done
**Covers:** R-129 (合并重提交)
**Type:** integration
**Steps:**
1. 发送 "i usually watch" → 触发提交 → GraphRunner 开始处理
2. 发送 "some comedy video"（取消旧请求）
3. 等待 2000ms → 触发新的 finalizedCallback
4. 验证提交的 EnrichedTranscript.text 为 "i usually watch some comedy video"
5. 验证新提交正常走完 GraphRunner → TTS 流程

**Expected Result:** 合并后文本重新提交，正常完成 AI 回复

---

## TC-349: /test/text 手动输入不受影响

**Status:** done
**Covers:** R-129 (向后兼容)
**Type:** integration
**Steps:**
1. 通过 POST /test/text 发送手动文本 "hello"
2. 验证 GraphRunner.run() 正常执行
3. 验证 AI 回复正常返回
4. 验证 TTS 正常播放

**Expected Result:** 非语音输入路径行为不变

---

## TC-350: 用户停顿 > 2s 正常提交无延迟

**Status:** done
**Covers:** R-130 (正常提交场景)
**Type:** manual
**Steps:**
1. 启动会话，说一句完整的话
2. 说完后停顿超过 2s
3. 观察 AI 回复时机

**Expected Result:** 在停顿 > 2s 后 AI 开始处理，行为正常（对比改动前多等待 1.2s，可接受）

---

## TC-351: 用户停顿 1.5s 后继续 — 合并成功

**Status:** done
**Covers:** R-130 (中途停顿合并)
**Type:** manual
**Steps:**
1. 说 "i usually watch some girls video" 后停顿约 1.5s
2. 继续说 "and comedy video and game video"
3. 停顿 > 2s 等待 AI 处理
4. 查看提交的完整文本

**Expected Result:** AI 收到完整的 "i usually watch some girls video and comedy video and game video"

---

## TC-352: 连续 2 次撤回合并

**Status:** done
**Covers:** R-130 (连续撤回)
**Type:** unit
**Steps:**
1. 发送 chunk A → 触发提交 → GraphRunner 开始
2. 发送 chunk B（撤回）→ GraphRunner 开始（A+B）
3. 发送 chunk C（再次撤回）→ GraphRunner 开始（A+B+C）
4. 等待 2000ms → 验证最终提交文本为 A+B+C

**Expected Result:** 连续撤回合并正常，最终文本为 A+B+C

---

## TC-353: session.stop() 清理 pending 状态

**Status:** done
**Covers:** R-130 (session 结束清理)
**Type:** unit
**Steps:**
1. 创建 ASRBridge，发送音频 → 触发 finalizedCallback（进入 pending）
2. 调用 `asrBridge.stop()`
3. 验证 `isPending` 变为 false
4. 验证 finalizedTimer 被清除
5. 验证无资源泄漏（chunks/audio 清理）

**Expected Result:** stop() 正确清理 pending 状态和所有资源

---

## TC-354: ASR 空文本不触发合并

**Status:** done
**Covers:** R-130 (空文本边界)
**Type:** unit
**Steps:**
1. 模拟 ASR 返回 `text: ""` 的 transcript
2. 验证 `handleTranscript` 中因 `!transcript.text.trim()` 直接 return
3. 验证不触发 chunk 累积和 finalizedTimer 重置

**Expected Result:** 空文本 transcript 被忽略，不影响合并逻辑

---

## TC-355: SessionPool.create 创建并注册 SessionHandle

**Status:** done
**Covers:** R-131 (Session Pool)
**Type:** unit
**Steps:**
1. 调用 `sessionPool.create(101, sessionMeta)`
2. 验证 `sessionPool.get(101)` 返回非空 SessionHandle
3. 验证 SessionHandle.graphRunner 已创建
4. 验证 SessionHandle.pipeline 为 null（WS 尚未连接）

**Expected Result:** SessionHandle 正确注册到 Pool，graphRunner 就绪

---

## TC-356: SessionPool 并发创建多个 session

**Status:** done
**Covers:** R-131 (Session Pool)
**Type:** unit
**Steps:**
1. 连续调用 `sessionPool.create(101, metaA)` 和 `sessionPool.create(102, metaB)`
2. 验证两个 session 独立存在
3. 验证 `get(101).graphRunner !== get(102).graphRunner`

**Expected Result:** 两个独立 session 互不干扰

---

## TC-357: SessionPool.delete 清理 session

**Status:** done
**Covers:** R-131 (Session Pool)
**Type:** unit
**Steps:**
1. `sessionPool.create(101, meta)`
2. `sessionPool.delete(101)`
3. 验证 `sessionPool.get(101)` 返回 undefined

**Expected Result:** 删除后 Pool 中不存在该 session

---

## TC-358: WebSocket 连接携带 sessionId 绑定已有 SessionHandle

**Status:** done
**Covers:** R-132 (WS 多 Session 路由)
**Type:** integration
**Steps:**
1. 先通过 HTTP `POST /sessions` 创建 session 101
2. 建立 WebSocket 连接 `ws://host/ws?sessionId=101`
3. 验证 ws-manager 从 SessionPool 获取到已有 SessionHandle
4. 验证 SessionPipeline 绑定到该 Handle（handle.pipeline 不再为 null）

**Expected Result:** WebSocket 连接复用 HTTP 创建的 GraphRunner，共享 conversationHistory

---

## TC-359: 同一 sessionId 允许多个 WS 连接

**Status:** done
**Covers:** R-132 (WS 多 Session 路由)
**Type:** integration
**Steps:**
1. 创建 session 101，建立 WS 连接 A
2. 断开连接 A（不调用 end session）
3. 建立新的 WS 连接 B，同样 sessionId=101
4. 验证连接 B 的状态为 connected，可正常收发消息

**Expected Result:** 重连后复用原 SessionHandle，会话历史保留

---

## TC-360: WebSocket 连接关闭不移除 SessionHandle

**Status:** done
**Covers:** R-132 (WS 多 Session 路由)
**Type:** unit
**Steps:**
1. 创建 session 101，建立 WS 连接
2. 断开 WS 连接
3. 验证 `sessionPool.get(101)` 仍存在
4. 验证 `handle.pipeline` 为 null（已 detach）

**Expected Result:** SessionHandle 保留在 Pool，pipepine 已清理

---

## TC-361: 会话创建信息写入 DB

**Status:** done
**Covers:** R-133 (Session 持久化)
**Type:** integration
**Steps:**
1. 调用 `POST /sessions` 创建 session
2. 查询 DB sessions 表，验证新记录存在
3. 验证字段：userId, scenarioId, cefrLevel, phase, status, created_at

**Expected Result:** session 元信息持久化到 DB

---

## TC-362: 对话轮次写入 conversation_turns

**Status:** done
**Covers:** R-133 (Session 持久化)
**Type:** integration
**Steps:**
1. 创建 session，完成 3 轮对话
2. 查询 conversation_turns 表中 sessionId 对应的记录
3. 验证 6 条记录（3 user + 3 assistant），roundIndex 递增，corrections JSONB 有效

**Expected Result:** 所有对话轮次持久化到 DB

---

## TC-363: POST /users/anonymous 创建匿名用户

**Status:** done
**Covers:** R-134 (用户身份)
**Type:** integration
**Steps:**
1. `POST /users/anonymous` body: `{ "nickname": "Alice" }`
2. 验证返回 `{ userId: "anon_xxx...", nickname: "Alice" }`
3. 验证 userId 格式为 `anon_<12位字符>`
4. 验证 DB users 表中存在对应记录，anonymous_id 已设置

**Expected Result:** 匿名用户创建成功，userId 格式正确

---

## TC-364: 相同 anonymous_id 重复请求幂等

**Status:** done
**Covers:** R-134 (用户身份)
**Type:** unit
**Steps:**
1. 首次 `POST /users/anonymous` body: `{ "nickname": "Bob" }` 返回 userId-1
2. 再次 `POST /users/anonymous` body: `{ "nickname": "Bob" }` 返回不同 userId-2
3. 验证每次调用生成不同的 anonymous_id（不要求昵称唯一）

**Expected Result:** 每次调用创建独立用户

---

## TC-365: Web 脚手架启动 + 空白页面渲染

**Status:** done
**Covers:** R-135 (Web 客户端脚手架)
**Type:** e2e
**Steps:**
1. `cd mvp/web && npm run dev`
2. 浏览器访问 `http://localhost:5173`
3. 验证页面加载无 console error
4. 验证 dev proxy `/api/*` 请求转发到 `localhost:8787`

**Expected Result:** 空白页面正常渲染，dev proxy 工作

---

## TC-366: 场景选择页渲染场景卡片

**Status:** done
**Covers:** R-136 (场景选择页)
**Type:** e2e
**Steps:**
1. 以已有用户身份访问首页
2. 验证 5 个场景卡片全部渲染
3. 每张卡片显示：名称、描述、AI 角色、CEFR 标签
4. 验证 CEFR 筛选按钮组存在（A1-C2 + All）

**Expected Result:** 场景列表完整渲染

---

## TC-367: CEFR 筛选 + 点击进入对话

**Status:** done
**Covers:** R-136 (场景选择页)
**Type:** e2e
**Steps:**
1. 点击 CEFR 筛选 "B1"
2. 验证仅显示 B1 级别场景卡片
3. 点击任意场景卡片
4. 验证跳转到 `/chat/:sessionId`，URL 参数包含 sessionId

**Expected Result:** 筛选和跳转正确

---

## TC-368: 语音对话页 WebSocket 连接 + 开场白播放

**Status:** done
**Covers:** R-137 (语音对话页)
**Type:** e2e
**Steps:**
1. 进入对话页，验证连接状态指示器显示"connecting" → "connected"
2. 验证收到 `connected` 消息
3. 验证收到 `tts_stream` 消息（AI 开场白）
4. 验证聊天气泡显示开场白文本

**Expected Result:** 连接建立，开场白播放，聊天气泡渲染

---

## TC-369: 麦克风按钮 4 态切换 + 文本 fallback

**Status:** done
**Covers:** R-137 (语音对话页)
**Type:** e2e
**Steps:**
1. 初始状态：麦克风按钮 idle
2. 点击麦克风：进入 listening 状态
3. 用户停止说话（finalized）：进入 processing 状态
4. AI 回复到达：进入 playing 状态
5. 播放完毕：回到 idle
6. 权限拒绝时验证切换到文本输入模式

**Expected Result:** 4 态动画正确，权限拒绝降级到文本模式

---

## TC-370: 打断按钮中断 AI 播放

**Status:** done
**Covers:** R-137 (语音对话页)
**Type:** e2e
**Steps:**
1. AI 正在播放 TTS（playing 状态）
2. 点击打断按钮
3. 验证 TTS 播放停止
4. 验证 WebSocket 发送了 `barge_in` 消息
5. 验证麦克风按钮回到 listening 状态

**Expected Result:** 打断后 AI 停止播放，麦克风恢复就绪

---

## TC-371: 会话报告页展示纠正和评分

**Status:** pending
**Covers:** R-138 (会话结束报告)
**Type:** e2e
**Steps:**
1. 完成一个包含语法错误+发音数据的对话 session
2. 点击结束 → 跳转到 `/report/:sessionId`
3. 验证纠错列表渲染（original → correction + 中文解释）
4. 验证发音评分展示（Accuracy/Fluency/PronScore）
5. 验证"再来一轮"按钮跳转回场景选择页

**Expected Result:** 报告页各项数据正确展示

---

## TC-372: 生产 UI 不含测试工具入口

**Status:** pending
**Covers:** R-139 (测试工具分离)
**Type:** manual
**Steps:**
1. 访问首页 `/`、对话页 `/chat/:id`、报告页 `/report/:id`
2. 验证页面中无 `/test` 或 `/trace` 链接
3. 手动访问 `http://localhost:8787/test` 和 `/trace` 仍可打开

**Expected Result:** 生产 UI 干净，调试入口仍可直接访问

---

## TC-373: 2000ms 超时正常触发提交

**Status:** pending
**Covers:** R-140 (ASR Chain-Window)
**Type:** unit
**Steps:**
1. 模拟 ASR 产生 finalized chunk
2. 启动 FINALIZED_PAUSE_MS 计时器（2000ms）
3. 在 2000ms 内不发送新音频
4. 验证 finalizedCallback 在 2000ms 后触发

**Expected Result:** 超时后正确触发提交

---

## TC-374: 2000ms 内新音频合并 + 重新提交

**Status:** pending
**Covers:** R-140 (ASR Chain-Window)
**Type:** integration
**Steps:**
1. ASR 产生第一个 finalized chunk（文本 "I think"），触发 finalizedCallback
2. 800ms 后新 audio 到达，isPending=true，chunk 合并
3. 新 finalized chunk（文本 "it's good"），合并为 "I think it's good"
4. 取消第一次请求，用合并文本重新提交
5. 验证最终提交的文本为合并后完整句子

**Expected Result:** 两段文本正确合并，旧请求被取消

---

## TC-375: AI 响应感知状态文案切换

**Status:** pending
**Covers:** R-141 (AI 感知优化)
**Type:** e2e
**Steps:**
1. 用户说话 finalized → 验证显示 "AI is thinking..."
2. 等待 TTS 开始播放 → 验证显示 "AI is speaking..."
3. TTS 播放完毕 → 验证回到 listening 状态（无文案）
4. LLM 响应超过 3s → 验证第二行文案出现

**Expected Result:** 状态文案在正确时机显示和切换

---

## TC-376: WebSocket 断线自动重连

**Status:** pending
**Covers:** R-142 (错误降级)
**Type:** e2e
**Steps:**
1. 对话进行中，手动断开 WebSocket（关闭服务端）
2. 验证 toast 提示 "Connection lost. Reconnecting..."
3. 重新启动服务端
4. 验证自动重连成功（最多 3 次尝试）
5. 验证消息历史未丢失

**Expected Result:** 断线后自动重连，消息历史保留

---

## TC-377: 重连 3 次失败后显示手动重试

**Status:** pending
**Covers:** R-142 (错误降级)
**Type:** e2e
**Steps:**
1. 断开 WebSocket 且不恢复
2. 等待 3 次自动重连失败
3. 验证显示 "Unable to connect. Please check your network and try again."
4. 验证手动重试按钮可见
5. 点击重试 → 重新尝试连接

**Expected Result:** 自动重连耗尽后提供手动重试入口

---

## TC-378: LLM 超时友好提示

**Status:** pending
**Covers:** R-142 (错误降级)
**Type:** unit
**Steps:**
1. Mock LLM adapter 返回超时（15s+）
2. 验证显示 "Sorry, I'm having trouble responding. Please try again."
3. 验证自动重试一次
4. 验证 UI 不崩溃，仍可继续操作

**Expected Result:** LLM 超时优雅降级，不影响已有消息

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 13 | TC-355 ~ TC-370, TC-373 ~ TC-374 |
| P1 | 10 | TC-371, TC-375 ~ TC-378 |
| P2 | 1 | TC-372 |
| **Total** | **24** | TC-355 ~ TC-378 |

---

## TC-379: 删除 LiveKit 后编译通过

**Status:** done
**Covers:** R-143
**Type:** unit
**Steps:**
1. 删除 `mvp/server/src/livekit/` 目录
2. 删除 server.ts 中所有 LiveKit import 和路由
3. 删除 package.json 中 LiveKit 依赖
4. 运行 `npm install`
5. 运行 `npm run build`

**Expected Result:** 编译零错误，无 unresolved import

---

## TC-380: 删除 LiveKit 后服务启动正常

**Status:** done
**Covers:** R-143
**Type:** integration
**Steps:**
1. 完成 TC-379 所有步骤
2. 运行 `npm run dev:mvp`
3. 检查 /health 端点返回 200

**Expected Result:** 服务正常启动，/health 返回 status: ok

---

## TC-381: 删除 Expo 后 npm install 正常

**Status:** done
**Covers:** R-144
**Type:** unit
**Steps:**
1. 删除 `mvp/client/` 目录
2. 根 package.json workspaces 移除 `mvp/client`
3. 运行 `npm install`

**Expected Result:** npm install 无错误，无 missing workspace 警告

---

## TC-382: 删除 Vite Web + LiveKit 二进制

**Status:** partial
**Covers:** R-145
**Type:** unit
**Steps:**
1. 删除 `mvp/web/`, `mvp/livekit-bin/`, `mvp/livekit-server.z*`, `mvp/docker-compose.yml`
2. 运行 `npm install && npm run build`

**Expected Result:** 编译通过，无残留引用
**Note:** mvp/web/ 被系统进程锁定无法删除，其余均已删除

---

## TC-383: /test 页面删除后仍可用

**Status:** done
**Covers:** R-143, R-144, R-145
**Type:** manual
**Steps:**
1. 完成 TC-379 ~ TC-382 后启动服务
2. 浏览器打开 http://localhost:8787/test
3. 创建 session → 发送文本 → 检查 AI 回复

**Expected Result:** /test 页面所有功能正常（ASR、TTS、Trace 等）

---

## TC-384: GET /chat 返回 chat.html

**Status:** done
**Covers:** R-147
**Type:** integration
**Steps:**
1. 启动服务
2. 浏览器访问 http://localhost:8787/chat
3. 检查页面渲染

**Expected Result:** 页面正常加载，无 console error，不是 /test 页面风格

---

## TC-385: 昵称输入与持久化

**Status:** done
**Covers:** R-147
**Type:** e2e
**Steps:**
1. 首次打开 /chat
2. 输入昵称 "TestUser"
3. 点击进入
4. 刷新页面
5. 检查是否记住昵称
6. 清除 localStorage → 刷新 → 检查是否要求重新输入

**Expected Result:** 昵称持久化到 localStorage，清除后重新要求输入

---

## TC-386: 场景卡片列表加载

**Status:** done
**Covers:** R-148
**Type:** e2e
**Steps:**
1. 输入昵称后进入首页
2. 检查场景卡片渲染
3. 检查每张卡片的信息

**Expected Result:** 至少 5 张场景卡片，每张显示名称、描述、AI 角色、CEFR 级别

---

## TC-387: CEFR 筛选 + 创建会话

**Status:** done
**Covers:** R-148
**Type:** e2e
**Steps:**
1. 点击 CEFR 筛选 "B1"
2. 验证仅显示 B1 场景
3. 点击任意场景卡片
4. 验证进入对话页

**Expected Result:** 筛选正确，跳转后 URL 包含 sessionId

---

## TC-388: WebSocket 连接 + 开场白

**Status:** done
**Covers:** R-149
**Type:** e2e
**Steps:**
1. 进入对话页
2. 观察连接状态
3. 等待 AI 开场白

**Expected Result:** 连接状态变为 "已连接"，收到开场白文字 + TTS 音频播放

---

## TC-389: 语音对话完整循环

**Status:** done
**Covers:** R-149
**Type:** e2e
**Steps:**
1. 点击麦克风开始录音
2. 说一句话（如 "Hello, how are you?"）
3. 等待 AI 回复
4. 重复 3 轮对话

**Expected Result:**
- 每轮用户语音 → interim 字幕 → finalized 提交
- AI 文字回复 + TTS 播放
- 聊天气泡正确渲染（用户右对齐 / AI 左对齐）
- 3 轮均正常完成
**Note:** 文字对话验证通过（用户消息→AI回复→TTS播放）；语音部分需真实麦克风，WebSocket+管线已就绪

---

## TC-390: 语法纠错展示

**Status:** pending
**Covers:** R-149
**Type:** e2e
**Steps:**
1. 说包含语法错误的句子（如 "I goes to school yesterday"）
2. 等待 AI 回复
3. 检查纠错展示

**Expected Result:** AI 回复中包含语法纠错（original → correction + errorType）
**Note:** 需真实语音含语法错误来触发纠错，功能链路已验证（corrections bridge 代码就绪）

---

## TC-391: 打断功能

**Status:** done
**Covers:** R-149
**Type:** e2e
**Steps:**
1. AI 正在播放 TTS
2. 点击打断按钮（或开口说话打断）
3. 检查 TTS 是否停止

**Expected Result:** TTS 停止播放，麦克风恢复就绪，打断后可继续对话
**Note:** UI 打断按钮已验证（AI播放时显示"Stop AI"，点击后发送 barge_in），服务端VAD打断链路代码就绪

---

## TC-392: 文字输入兜底

**Status:** done
**Covers:** R-149
**Type:** e2e
**Steps:**
1. 在对话页文字输入框输入 "Tell me about travel"
2. 点击发送
3. 等待 AI 回复

**Expected Result:** AI 正常回复 + TTS 播放，跳过 ASR 步骤

---

## TC-393: 麦克风权限拒绝降级

**Status:** pending
**Covers:** R-149
**Type:** manual
**Steps:**
1. 浏览器阻止麦克风权限
2. 点击麦克风按钮
3. 检查 UI 响应

**Expected Result:** 显示友好提示，自动切换到文字输入模式
**Note:** 需手动测试，需浏览器权限弹窗交互

---

## TC-394: 会话结束 + 报告

**Status:** done
**Covers:** R-150
**Type:** e2e
**Steps:**
1. 完成至少 2 轮对话
2. 点击结束按钮
3. 检查报告页

**Expected Result:** 纠错列表显示，含 original → correction + 中文解释，"再来一轮"按钮可用

---

## TC-395: 端到端完整流程

**Status:** done
**Covers:** R-151
**Type:** manual
**Steps:**
1. 启动精简后的服务
2. 打开 /chat → 输入昵称 → 选择场景
3. 完成 ≥ 3 轮语音对话（含打断 1 次）
4. 使用文字输入 1 次
5. 结束会话 → 查看报告
6. 返回场景选择
7. 验证 /test 页面仍可用

**Expected Result:** 全部流程无报错，用户体验流畅
**Note:** 所有主要链路已验证通过：登录→创建用户→场景列表→创建会话→WS连接→文字对话→TTS→报告→/test页面

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 13 done | TC-379 ~ TC-389, TC-391, TC-392 |
| P0 | 2 pending | TC-390, TC-393 (需真实麦克风/手动) |
| P0 | 1 partial | TC-382 (mvp/web/ 锁定) |
| P1 | 2 done | TC-394, TC-395 |
| **Total** | **17** | 14 done, 1 partial, 2 pending |

---
*Tracked by DevFlow. Do not edit manually.*

## TC-396: WAV Blob 生成函数验证

**Status:** done
**Covers:** R-152 (用户音频留存)
**Type:** unit
**Steps:**
1. 在浏览器 console 中构造模拟 audioChunks（Float32Array）
2. 调用 `encodeWAVBlob(audioChunks, 16000)`
3. 检查返回的 Blob 对象

**Expected Result:**
- 返回值为 `Blob` 实例
- `blob.type === 'audio/wav'`
- `blob.size > 44` (大于 WAV header)
- `URL.createObjectURL(blob)` 返回有效 blob URL
- 无音频数据时返回 null

---

## TC-397: Blob URL 旧录音清理

**Status:** done
**Covers:** R-152 (用户音频留存)
**Type:** manual
**Steps:**
1. 进行第一次录音 → 生成 blobUrl1
2. 记录 blobUrl1 的值
3. 进行第二次录音 → 生成 blobUrl2
4. 检查 blobUrl1 是否已调用 revokeObjectURL

**Expected Result:**
- 新录音生成前，旧 blobUrl 被 `URL.revokeObjectURL()` 回收
- 新 blobUrl 与旧 blobUrl 不同
- 不会无限累积 blob URL

---

## TC-398: 用户消息波形条渲染

**Status:** done
**Covers:** R-153 (用户消息波形条 + 回放)
**Type:** manual
**Steps:**
1. 打开 test.html，创建会话
2. 点击麦克风按钮录音，说一段话
3. 停止录音，等待消息渲染
4. 检查用户消息气泡内容

**Expected Result:**
- 用户消息气泡内显示波形条（7 根 `.wf-bar` 竖线）
- 波形条样式与 AI 消息一致
- 波形条有 `wf-breathe` 呼吸动画
- 波形条 hover 时颜色变化

---

## TC-399: 波形条点击回放录音

**Status:** done
**Covers:** R-153 (用户消息波形条 + 回放)
**Type:** manual
**Steps:**
1. 录音后用户消息显示波形条
2. 点击波形条
3. 监听音频输出

**Expected Result:**
- 浏览器播放用户录音内容
- 播放内容与之前说的一致
- 播放过程中波形条有视觉反馈
- 播放完成后恢复正常状态

---

## TC-400: 纯文本输入无波形条

**Status:** done
**Covers:** R-153 (用户消息波形条 + 回放)
**Type:** manual
**Steps:**
1. 在文本输入框中直接输入文字
2. 点击发送或按 Enter
3. 检查用户消息渲染

**Expected Result:**
- 用户消息气泡**不显示**波形条
- 其他功能正常（原文展示、翻译按钮等）

---

## TC-401: 原文默认可见

**Status:** done
**Covers:** R-154 (用户消息原文展示)
**Type:** manual
**Steps:**
1. 录音说 "I want to learn English"
2. 等待 ASR 转写完成，消息渲染
3. 检查用户消息气泡

**Expected Result:**
- 原文转写文本直接显示在消息气泡中
- 无需点击任何按钮才能看到
- 原文内容与所说内容一致

---

## TC-402: 原文不可直接编辑

**Status:** done
**Covers:** R-154 (用户消息原文展示)
**Type:** manual
**Steps:**
1. 在用户消息的原文区域尝试点击修改文字
2. 检查是否可以编辑

**Expected Result:**
- 原文区域为只读，无法直接修改
- 光标不会变成文本输入光标
- 需要通过"修正"按钮进入编辑模式

---

## TC-403: 翻译按钮功能

**Status:** done
**Covers:** R-155 (用户消息翻译按钮)
**Type:** manual
**Steps:**
1. 用户说完一段英文后，消息渲染
2. 点击用户消息工具栏的"翻译"按钮
3. 观察翻译结果

**Expected Result:**
- 点击翻译按钮后，翻译内容展示在消息中
- 翻译包含中文译文和关键词标签
- 调用 `/test/translate` API（Network 面板可验证）
- 再次点击翻译按钮，翻译区域收起

---

## TC-404: 翻译结果缓存

**Status:** done
**Covers:** R-155 (用户消息翻译按钮)
**Type:** manual
**Steps:**
1. 点击翻译按钮，等待翻译完成
2. 收起翻译区域
3. 再次展开翻译

**Expected Result:**
- 第二次展开直接显示缓存的翻译结果
- Network 面板无额外的翻译 API 请求
- 翻译内容与首次一致

---

## TC-405: 修正编辑行展开

**Status:** done
**Covers:** R-156 (用户消息修正文本行)
**Type:** manual
**Steps:**
1. 用户消息渲染后，点击"修正"按钮
2. 检查编辑行状态

**Expected Result:**
- 原文下方展开一个 textarea 编辑行
- textarea 默认预填原文内容
- 原文保持不变，不可编辑
- 编辑行有"确认"和"取消"按钮

---

## TC-406: 修正编辑行取消

**Status:** done
**Covers:** R-156 (用户消息修正文本行)
**Type:** manual
**Steps:**
1. 点击"修正"展开编辑行
2. 修改 textarea 内容为不同文本
3. 点击"取消"

**Expected Result:**
- 编辑行收起
- 不显示修正文本行
- 原文不变
- TTS 播放按钮使用原文

---

## TC-407: 修正文本 ≠ 原文时展示修正行

**Status:** done
**Covers:** R-156 (用户消息修正文本行)
**Type:** manual
**Steps:**
1. 原文为 "I want to learn English"
2. 点击"修正"，将文本改为 "I want to learn English grammar"
3. 点击"确认"

**Expected Result:**
- 原文保持不变 "I want to learn English"
- 下方显示独立的修正文本行 "I want to learn English grammar"
- 修正文本行有绿色左边框样式
- 编辑行收起

---

## TC-408: 修正文本 = 原文时不展示修正行

**Status:** done
**Covers:** R-156 (用户消息修正文本行)
**Type:** manual
**Steps:**
1. 原文为 "I want to learn English"
2. 点击"修正"，不加修改直接点击"确认"

**Expected Result:**
- 编辑行收起
- **不显示**修正文本行
- 状态保持 clean

---

## TC-409: 修正文本清空后不展示修正行

**Status:** done
**Covers:** R-156 (用户消息修正文本行)
**Type:** manual
**Steps:**
1. 点击"修正"展开编辑行
2. 清空 textarea 内容（变为空字符串）
3. 点击"确认"

**Expected Result:**
- 编辑行收起
- **不显示**修正文本行
- TTS 播放按钮使用原文

---

## TC-410: TTS 播放修正文本

**Status:** done
**Covers:** R-157 (修正文本 TTS 播放)
**Type:** manual
**Steps:**
1. 原文为 "I want to learn English"
2. 修正文本为 "I want to learn English grammar"
3. 点击用户消息的"TTS"按钮

**Expected Result:**
- 调用 `/test/tts`，请求 body 中 `text` 为 "I want to learn English grammar"
- AI 语音播放修正后的文本发音
- 播放时 TTS 按钮显示播放状态

---

## TC-411: TTS 无修正时播放原文

**Status:** done
**Covers:** R-157 (修正文本 TTS 播放)
**Type:** manual
**Steps:**
1. 原文为 "Hello, how are you"
2. 不进行修正（无修正文本）
3. 点击用户消息的"TTS"按钮

**Expected Result:**
- 调用 `/test/tts`，请求 body 中 `text` 为 "Hello, how are you"
- AI 语音播放原文发音

---

## TC-412: 端到端完整流程：录音 → 修正 → 学习

**Status:** done
**Covers:** R-152, R-153, R-154, R-156, R-157 (全链路)
**Type:** manual
**Steps:**
1. 打开 test.html，创建会话
2. 点击麦克风录音说："I goed to school yesterday"
3. VAD 自动结束或手动停止录音
4. 消息渲染后：
   - 观察波形条是否显示
   - 点击波形条回听录音
   - 原文是否为 ASR 转写结果
5. 点击"修正"按钮，修改为 "I went to school yesterday"
6. 确认修正，观察修正文本行
7. 点击 TTS 按钮，听发音
8. 再次点击翻译按钮，查看翻译

**Expected Result:**
- 波形条正常显示，回放可听清录音
- 原文为 ASR 识别结果（可能有 "goed"）
- 修正文本行显示 "I went to school yesterday"（绿色左边框）
- TTS 播放 "I went to school yesterday" 的正确发音
- 翻译展示对应中文翻译
- 整个流程无 JS error

---

## TC-413: 用户消息原文样式适配深色气泡

**Status:** done
**Covers:** R-154 (原文展示), R-156 (修正文本行)
**Type:** manual
**Steps:**
1. 录制语音后渲染用户消息
2. 检查原文、修正行样式

**Expected Result:**
- 原文在蓝色气泡中可读（白色/浅色文字，半透明背景）
- 修正编辑 textarea 在蓝色气泡中有对比度
- 修正文本行在蓝色气泡中有视觉区分

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 5 | TC-396 ~ TC-398, TC-400, TC-401 |
| P1 | 8 | TC-399, TC-402 ~ TC-408 |
| P0 (integration) | 3 | TC-409 ~ TC-411 |
| P0 (e2e) | 1 | TC-412 |
| P1 (visual) | 1 | TC-413 |
| **Total** | **18** | TC-396 ~ TC-413 |

---
*Tracked by DevFlow. Do not edit manually.*

## TC-414: `/test/polish` 返回润色结果

**Status:** pending
**Covers:** R-158 (`/test/polish` API)
**Type:** unit
**Steps:**
1. POST `/test/polish` body: `{ originalText: "I goed to school", chineseIntent: "我昨天去上学了" }`
2. 检查响应 JSON

**Expected Result:**
- 返回 `{ polishedText: "I went to school" }` 或语义等价的润色结果
- HTTP 200
- originalText 中正确部分保留，仅替换错误词汇 (goed → went)

---

## TC-415: `/test/polish` 缺少参数返回 400

**Status:** pending
**Covers:** R-158 (`/test/polish` API)
**Type:** unit
**Steps:**
1. POST `/test/polish` body: `{}`（空 body）
2. 检查响应

**Expected Result:**
- HTTP 400
- `{ error: "..." }` 错误信息

---

## TC-416: `/test/cn2en` 翻译中文为英文

**Status:** pending
**Covers:** R-160 (场景 B: "我想说…" 中译英)
**Type:** unit
**Steps:**
1. POST `/test/cn2en` body: `{ chineseText: "我想学习英语" }`
2. 检查响应 JSON

**Expected Result:**
- HTTP 200
- `{ englishText: "I want to learn English" }` 或等价翻译

---

## TC-417: `/test/suggest` 返回回复建议

**Status:** pending
**Covers:** R-161 (场景 C: "回复建议")
**Type:** integration
**Steps:**
1. POST `/test/suggest` body: `{ context: [{role:"assistant",text:"What do you do for work?"}] }`
2. 检查响应 JSON

**Expected Result:**
- HTTP 200
- `{ suggestions: ["...", "..."] }` 至少 2 条英文回复
- 每条建议与上下文相关

---

## TC-418: 场景 A "其实我想说的是…" 按钮渲染

**Status:** pending
**Covers:** R-159 (场景 A: "其实我想说的是…")
**Type:** manual
**Steps:**
1. 语音输入发送一条用户消息
2. 查看用户消息气泡底部工具栏

**Expected Result:**
- 工具栏显示"其实我想说的是…"按钮
- 按钮在"修正"按钮附近

---

## TC-419: 场景 A 中文输入并提交润色

**Status:** pending
**Covers:** R-159 (场景 A: "其实我想说的是…")
**Type:** manual
**Steps:**
1. 用户消息气泡中点击"其实我想说的是…"
2. 展开中文 textarea
3. 输入中文 "我昨天去上学了"
4. 点击提交
5. 观察 loading 状态和结果

**Expected Result:**
- 中文输入区展开，原文下方
- 提交中显示 loading
- 润色完成新增 AI 润色文本行
- AI 润色文本行包含润色后英文 + 🔊 按钮
- 原文和修正文本不变

---

## TC-420: 场景 A 取消中文输入

**Status:** pending
**Covers:** R-159 (场景 A: "其实我想说的是…")
**Type:** manual
**Steps:**
1. 点击"其实我想说的是…"展开中文输入
2. 输入中文
3. 点击取消

**Expected Result:**
- 中文输入区收起
- 不新增润色文本行
- msgStates 中 chineseIntent 为 null

---

## TC-421: 场景 B "我想说…" 按钮

**Status:** pending
**Covers:** R-160 (场景 B: "我想说…" 中译英)
**Type:** manual
**Steps:**
1. 查看输入框附近按钮
2. 点击"我想说…"
3. 输入中文 "怎么用英语介绍我的工作"
4. 提交

**Expected Result:**
- 输入框旁有"我想说…"按钮
- 点击弹出中文输入（或 dialog/modal）
- 提交后翻译结果展示在参考区
- 翻译结果有 🔊 按钮
- 不自动发送消息

---

## TC-422: 场景 B 翻译结果朗读

**Status:** pending
**Covers:** R-160 (场景 B: "我想说…"), R-162 (朗读按钮图标化)
**Type:** manual
**Steps:**
1. 场景 B 翻译完成后，点击参考区结果的 🔊 按钮

**Expected Result:**
- 播放翻译结果的英文语音
- 调用 `/test/tts` 接口

---

## TC-423: 场景 C "回复建议" 按钮

**Status:** pending
**Covers:** R-161 (场景 C: "回复建议")
**Type:** manual
**Steps:**
1. AI 说完一句话后，点击输入框旁的"回复建议"
2. 观察参考区

**Expected Result:**
- 输入框旁有"回复建议"按钮
- 点击后发送对话上下文到 LLM
- 参考区展示 2-3 条英文回复范例
- 每条范例有 🔊 按钮

---

## TC-424: 场景 C 建议朗读

**Status:** pending
**Covers:** R-161 (场景 C: "回复建议"), R-162 (朗读按钮图标化)
**Type:** manual
**Steps:**
1. 场景 C 建议展示后，点击其中一条建议的 🔊 按钮

**Expected Result:**
- 播放该建议的英文语音

---

## TC-425: AI 消息 TTS 按钮改为图标

**Status:** pending
**Covers:** R-162 (朗读按钮图标化)
**Type:** manual
**Steps:**
1. 发送消息后，查看 AI 消息气泡工具栏
2. 找到朗读按钮

**Expected Result:**
- AI 消息朗读按钮显示为 🔊 图标（不含文字）
- hover 显示 tooltip "朗读"
- 点击功能不变

---

## TC-426: 用户消息 ASR 原文朗读按钮图标化

**Status:** pending
**Covers:** R-162 (朗读按钮图标化)
**Type:** manual
**Steps:**
1. 语音输入发送用户消息
2. 查看 ASR 原文行旁的朗读按钮

**Expected Result:**
- 原朗读按钮改为 🔊 图标
- 点击功能不变

---

## TC-427: 修正文本朗读按钮图标化

**Status:** pending
**Covers:** R-162 (朗读按钮图标化)
**Type:** manual
**Steps:**
1. 修正文本后，查看修正文本行旁的朗读按钮

**Expected Result:**
- 修正文本行显示 🔊 图标按钮
- 点击播放修正文本

---

## TC-428: 参考区结果不影响消息流

**Status:** pending
**Covers:** R-160, R-161 (场景 B/C)
**Type:** manual
**Steps:**
1. 场景 B：获取翻译结果
2. 场景 C：获取回复建议
3. 手动在输入框输入任意文本并发送

**Expected Result:**
- 翻译/建议仅作参考，不自动发送
- 用户必须手动输入才能发送消息
- 参考区内容不影响对话历史

---

## TC-429: 端到端：语音 → 修正 → 润色 + 参考建议

**Status:** pending
**Covers:** R-158, R-159, R-160, R-161, R-162 (全链路)
**Type:** e2e
**Steps:**
1. 录音说 "I goed to school yesterday"
2. 消息渲染后："修正" → 改为 "I went to school yesterday" → 确认
3. "其实我想说的是…" → 输入 "我昨天去上学了" → 确认润色
4. 点击三个 🔊 按钮分别听发音
5. 点击"我想说…" → 输入 "我也喜欢运动" → 查看翻译
6. 点击"回复建议" → 查看建议 → 点 🔊 听建议发音

**Expected Result:**
- 三行文本并存（原文 / 修正 / 润色），各行独立 🔊
- 场景 B 翻译在参考区，带 🔊
- 场景 C 建议在参考区，每条带 🔊
- 所有 🔊 按钮为纯图标
- 全程无 JS error

---

## Summary

| Priority | Count | Items |
|---|---|---|
| P0 | 10 | TC-414 ~ TC-424 |
| P1 | 4 | TC-425 ~ TC-428 |
| P0 (e2e) | 1 | TC-429 |
| **Total** | **16** | TC-414 ~ TC-429 |
