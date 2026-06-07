import { PlaybackResult } from "./tts-bridge.js";

export interface DeliveryStatus {
  status: "heard" | "partial" | "unheard";
  heardSentences: string[];
  unheardSentences: string[];
  progressRatio: number;
  interruptReason?: "user_speaking" | "manual_stop";
}

export function buildDeliveryStatus(
  result: PlaybackResult,
  interruptReason?: "user_speaking" | "manual_stop"
): DeliveryStatus {
  if (result.progressRatio >= 0.95) {
    return {
      status: "heard",
      heardSentences: result.heardSentences,
      unheardSentences: [],
      progressRatio: result.progressRatio,
    };
  }
  if (result.progressRatio > 0) {
    return {
      status: "partial",
      heardSentences: result.heardSentences,
      unheardSentences: result.unheardSentences,
      progressRatio: result.progressRatio,
      interruptReason,
    };
  }
  return {
    status: "unheard",
    heardSentences: [],
    unheardSentences: result.unheardSentences,
    progressRatio: 0,
    interruptReason,
  };
}
