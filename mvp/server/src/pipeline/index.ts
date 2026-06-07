/**
 * Pipeline — re-exports all pipeline components
 */

// Core bridges
export { ASRBridge } from "./asr-bridge.js";
export type { ASRBridgeConfig } from "./asr-bridge.js";

export { TTSBridge } from "./tts-bridge.js";
export type { TTSBridgeConfig } from "./tts-bridge.js";

// Session pipeline
export { SessionPipeline } from "./session-pipeline.js";
export type { SessionPipelineConfig } from "./session-pipeline.js";

// Client VAD protocol
export { getDefaultVADConfig, processVADEvent } from "./client-vad.js";
export type { VADEvent, VADConfig } from "./client-vad.js";

// Barge-in handler
export { handleBargeIn } from "./barge-in-handler.js";
export type { BargeInContext, BargeInResult } from "./barge-in-handler.js";

// Server-side VAD
export {
  getDefaultServerVADConfig,
  createVADState,
  calculateRMS,
  rmsFromBase64,
  detectSpeechStart,
} from "./vad.js";
export type { VADConfig as ServerVADConfig, VADState } from "./vad.js";

// Echo handler
export { EchoMonitor, getDefaultEchoConfig } from "./echo-handler.js";
export type { EchoDetectionConfig, EchoEvent } from "./echo-handler.js";
