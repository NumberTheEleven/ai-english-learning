/**
 * 测试百炼 Fun-ASR 实时语音识别连接
 * 仅验证 WebSocket 连接和 run-task → task-started 握手
 */
import { ParaformerAdapter } from "./src/adapters/asr/paraformer.adapter.js";

// 加载环境变量
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

async function testConnection() {
  console.log("=== 百炼 Fun-ASR 连接测试 ===\n");
  console.log("API Key:", process.env.DASHSCOPE_API_KEY?.slice(0, 10) + "...");
  console.log("ASR Provider:", process.env.ASR_PROVIDER);

  // 创建适配器
  const adapter = new ParaformerAdapter();
  console.log("Adapter name:", adapter.name);

  // 监听转写事件
  adapter.onTranscript((transcript) => {
    console.log("\n[转写结果]");
    console.log("  text:", transcript.text);
    console.log("  isFinal:", transcript.isFinal);
    console.log("  confidence:", transcript.confidence);
    if (transcript.words) {
      console.log("  words:", transcript.words.length, "个词");
    }
  });

  // 启动会话
  console.log("\n正在连接 DashScope WebSocket...");
  const startTime = Date.now();

  try {
    await adapter.startSession({
      sampleRate: 16000,
      language: "multi",
      interimResults: true,
    });

    const elapsed = Date.now() - startTime;
    console.log(`\n✅ 连接成功！耗时 ${elapsed}ms`);
    console.log("   task-started 事件已收到，ASR 会话已就绪");

    // 发送一段静音测试（可选）
    console.log("\n发送 1 秒静音测试...");
    const silence = Buffer.alloc(16000 * 2); // 1秒 16kHz 16-bit PCM
    adapter.sendAudio(silence);

    // 等待可能的响应
    await new Promise((r) => setTimeout(r, 2000));

    // 结束会话
    console.log("\n正在关闭会话...");
    await adapter.endSession();
    console.log("✅ 会话已关闭");

    console.log("\n=== 测试通过 ===");
    process.exit(0);
  } catch (err) {
    console.error("\n❌ 连接失败:", err);
    process.exit(1);
  }
}

testConnection();
