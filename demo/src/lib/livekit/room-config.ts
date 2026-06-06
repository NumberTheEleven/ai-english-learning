import type { RoomOptions } from "livekit-client";
import { AudioPresets } from "livekit-client";

export const defaultRoomOptions: RoomOptions = {
  adaptiveStream: true,
  dynacast: true,
  audioCaptureDefaults: {
    autoGainControl: true,
    echoCancellation: true,
    noiseSuppression: true,
  },
  videoCaptureDefaults: {
    resolution: { width: 640, height: 480, frameRate: 30 },
  },
  publishDefaults: {
    audioPreset: AudioPresets.speech, // optimized for speech
    dtx: true, // discontinuous transmission
  },
};

export const roomConnectionDefaults = {
  maxRetries: 3,
  retryDelayMs: 1_000,
  disconnectTimeoutMs: 30_000,
};
