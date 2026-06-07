/**
 * Provider Factory
 * 统一的 Provider 工厂，基于配置创建适配器
 */

import { LLMAdapter } from "./llm/llm-adapter.js";
import { DeepgramAdapter } from "./asr/deepgram.adapter.js";
import { ParaformerAdapter } from "./asr/paraformer.adapter.js";
import { CartesiaAdapter } from "./tts/cartesia.adapter.js";
import { EdgeTTSAdapter } from "./tts/edge-tts.adapter.js";
import { AzureAdapter } from "./pronunciation/azure.adapter.js";
import { TencentSOEAdapter } from "./pronunciation/tencent-soe.adapter.js";
import { ASRProvider, TTSProvider, PronunciationProvider, AgentModelMapping } from "./types.js";

/**
 * Provider Factory
 *
 * 用法：
 *   const factory = getProviderFactory();
 *   const tutor = factory.getLLM("conversation-tutor");
 *   const response = await tutor.generate(messages);
 *
 * 模型配置：
 *   - 默认配置在 config.ts 的 DEFAULT_AGENT_MODELS
 *   - 可通过环境变量覆盖：AGENT_MODEL_xxx=model-name
 */
class ProviderFactory {
  private llmCache: Map<string, LLMAdapter> = new Map();
  private asrProvider: ASRProvider | null = null;
  private ttsProvider: TTSProvider | null = null;
  private pronunciationProvider: PronunciationProvider | null = null;

  /**
   * 获取指定 Agent 的 LLM 适配器
   * 同一 Agent 多次调用返回同一实例（缓存）
   */
  getLLM(agentName: keyof AgentModelMapping): LLMAdapter {
    if (!this.llmCache.has(agentName)) {
      const adapter = new LLMAdapter(agentName);
      this.llmCache.set(agentName, adapter);
      console.log(
        `[factory] Created LLM adapter for ${agentName}: ${adapter.config.model} (${adapter.config.provider})`
      );
    }
    return this.llmCache.get(agentName)!;
  }

  /**
   * 获取 ASR 适配器
   * Controlled by ASR_PROVIDER env var: "deepgram" (default) or "paraformer"
   */
  getASR(): ASRProvider {
    if (!this.asrProvider) {
      const provider = (process.env.ASR_PROVIDER ?? "deepgram").toLowerCase();
      switch (provider) {
        case "paraformer":
          this.asrProvider = new ParaformerAdapter();
          console.log("[factory] Created ASR adapter: DashScope Fun-ASR (fun-asr-realtime)");
          break;
        case "deepgram":
          this.asrProvider = new DeepgramAdapter();
          console.log("[factory] Created ASR adapter: Deepgram Nova-3 (multi)");
          break;
        default:
          throw new Error(`Unknown ASR provider: "${provider}". Use "deepgram" or "paraformer".`);
      }
    }
    return this.asrProvider;
  }

  /**
   * 获取 TTS 适配器
   * Cartesia (有 API Key) > Edge TTS (免费 fallback)
   */
  getTTS(): TTSProvider {
    if (!this.ttsProvider) {
      if (process.env.CARTESIA_API_KEY) {
        this.ttsProvider = new CartesiaAdapter();
        console.log("[factory] Created TTS adapter: Cartesia Sonic 3.5");
      } else {
        this.ttsProvider = new EdgeTTSAdapter();
        console.log("[factory] Created TTS adapter: Edge TTS (free, no API key)");
      }
    }
    return this.ttsProvider;
  }

  /**
   * 获取发音评估适配器
   * Controlled by PRONUNCIATION_PROVIDER env var: "azure" (default) or "tencent-soe"
   */
  getPronunciation(): PronunciationProvider {
    if (!this.pronunciationProvider) {
      const provider = (process.env.PRONUNCIATION_PROVIDER ?? "azure").toLowerCase();
      switch (provider) {
        case "tencent-soe":
          this.pronunciationProvider = new TencentSOEAdapter();
          console.log("[factory] Created Pronunciation adapter: Tencent SOE");
          break;
        case "azure":
          this.pronunciationProvider = new AzureAdapter();
          console.log("[factory] Created Pronunciation adapter: Azure Speech");
          break;
        default:
          throw new Error(`Unknown Pronunciation provider: "${provider}". Use "azure" or "tencent-soe".`);
      }
    }
    return this.pronunciationProvider;
  }

  /**
   * 打印所有 Agent 的模型配置
   */
  printModelConfig() {
    console.log("\n[factory] Agent Model Configuration:");
    console.log("=====================================");
    const agents: (keyof AgentModelMapping)[] = [
      "conversation-tutor",
      "teaching-engine",
      "text-evaluator",
      "safety-guard",
      "teaching-strategist",
      "response-agent",
      "scene-evaluator",
    ];
    for (const agent of agents) {
      try {
        const adapter = this.getLLM(agent);
        const info = adapter.getModelInfo();
        console.log(`  ${agent.padEnd(25)} → ${info.model} (${info.provider})`);
      } catch (err) {
        console.log(`  ${agent.padEnd(25)} → ERROR: ${(err as Error).message}`);
      }
    }
    console.log("=====================================\n");
  }
}

// 单例
let factoryInstance: ProviderFactory | null = null;

/**
 * 获取 Provider Factory 单例
 */
export function getProviderFactory(): ProviderFactory {
  if (!factoryInstance) {
    factoryInstance = new ProviderFactory();
  }
  return factoryInstance;
}

export type { ProviderFactory };
