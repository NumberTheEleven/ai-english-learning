/**
 * DashScope Real-time ASR Configuration
 *
 * Real-time speech recognition via DashScope WebSocket API.
 * Model: fun-asr-realtime (FunASR, supports Chinese-English code-switching)
 *
 * Docs: https://help.aliyun.com/zh/model-studio/fun-asr-realtime-websocket-api
 */

/** DashScope WebSocket endpoint for real-time inference */
export const PARAFORMER_WS_ENDPOINT = "wss://dashscope.aliyuncs.com/api-ws/v1/inference";

/** Default model name for real-time ASR (Fun-ASR, supersedes paraformer-realtime-v2) */
export const PARAFORMER_DEFAULT_MODEL = "fun-asr-realtime";

/** Default audio sample rate (Hz) */
export const PARAFORMER_DEFAULT_SAMPLE_RATE = 16000;

/** Audio format: PCM 16-bit little-endian */
export const PARAFORMER_AUDIO_FORMAT = "pcm" as const;

/** DashScope task routing (required for Fun-ASR / Qwen-ASR) */
export const PARAFORMER_TASK_GROUP = "audio" as const;
export const PARAFORMER_TASK = "asr" as const;
export const PARAFORMER_FUNCTION = "recognition" as const;

/** DashScope task actions */
export const PARAFORMER_ACTIONS = {
  RUN_TASK: "run-task",
  FINISH_TASK: "finish-task",
} as const;

/** DashScope server event names */
export const PARAFORMER_EVENTS = {
  TASK_STARTED: "task-started",
  RESULT_GENERATED: "result-generated",
  TASK_FINISHED: "task-finished",
  TASK_FAILED: "task-failed",
} as const;

/**
 * Build the run-task message for DashScope real-time ASR
 *
 * Required payload fields for Fun-ASR:
 *   task_group: "audio", task: "asr", function: "recognition"
 */
export function buildRunTaskMessage(taskId: string, sampleRate: number) {
  return {
    header: {
      action: PARAFORMER_ACTIONS.RUN_TASK,
      task_id: taskId,
      streaming: "duplex",
    },
    payload: {
      task_group: PARAFORMER_TASK_GROUP,
      task: PARAFORMER_TASK,
      function: PARAFORMER_FUNCTION,
      model: PARAFORMER_DEFAULT_MODEL,
      parameters: {
        sample_rate: sampleRate,
        format: PARAFORMER_AUDIO_FORMAT,
        enable_intermediate_result: true,
        enable_punctuation_prediction: true,
        enable_inverse_text_normalization: true,
      },
      input: {},
    },
  };
}

/**
 * Build the finish-task message to signal end of audio stream
 */
export function buildFinishTaskMessage(taskId: string) {
  return {
    header: {
      action: PARAFORMER_ACTIONS.FINISH_TASK,
      task_id: taskId,
      streaming: "duplex",
    },
    payload: {
      task_group: PARAFORMER_TASK_GROUP,
      task: PARAFORMER_TASK,
      function: PARAFORMER_FUNCTION,
      model: PARAFORMER_DEFAULT_MODEL,
      input: {},
    },
  };
}
