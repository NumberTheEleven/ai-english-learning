/**
 * Barge-in Handler
 * Processes client barge-in signals and coordinates TTS interruption
 */

import { TTSBridge } from "./tts-bridge.js";
import { ASRBridge } from "./asr-bridge.js";

export interface BargeInContext {
  ttsBridge: TTSBridge;
  asrBridge: ASRBridge;
  reason?: "user_speaking" | "manual_stop";
}

export interface BargeInResult {
  interrupted: boolean;
  strategy: "immediate" | "wait" | "finish";
  progressRatio: number;
}

/**
 * Handle a barge-in signal
 * 1. Interrupt TTS playback
 * 2. Resume ASR listening mode
 * 3. Return interruption details
 */
export function handleBargeIn(context: BargeInContext): BargeInResult {
  const { ttsBridge, reason } = context;

  if (!ttsBridge.speaking) {
    return { interrupted: false, strategy: "immediate", progressRatio: 0 };
  }

  // Get current progress and interrupt
  const progressRatio = ttsBridge.progressRatio;
  const strategy = ttsBridge.interrupt(progressRatio);

  console.log(`[barge-in] ${reason || "user_speaking"}: ${strategy} at ${(progressRatio * 100).toFixed(0)}%`);

  // ASR continues running — it will capture what the user says next

  return {
    interrupted: true,
    strategy,
    progressRatio,
  };
}
