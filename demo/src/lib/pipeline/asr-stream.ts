import { DeepgramAdapter } from "@/lib/adapters/deepgram.adapter";
import { float32ToInt16PCM, resample } from "./audio-processor";
import type { ASRStreamCallback, ASRConfig } from "@/lib/adapters/types";

const TARGET_SAMPLE_RATE = 16_000;
const CHUNK_DURATION_MS = 100; // Send audio every 100ms

export type ASRSessionState =
  | "idle"
  | "connecting"
  | "listening"
  | "error"
  | "stopping";

export interface ASROptions {
  apiKey?: string;
  language?: string;
  model?: string;
  interimResults?: boolean;
}

export class ASRStream {
  private deepgram: DeepgramAdapter | null = null;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private state: ASRSessionState = "idle";

  private audioBuffer: Float32Array[] = [];
  private callback: ASRStreamCallback | null = null;

  get currentState(): ASRSessionState {
    return this.state;
  }

  async start(callbacks: ASRStreamCallback, options?: ASROptions): Promise<void> {
    if (this.state !== "idle") {
      throw new Error(`Cannot start ASR in state: ${this.state}`);
    }

    this.callback = callbacks;
    this.state = "connecting";

    try {
      // Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: { ideal: TARGET_SAMPLE_RATE },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Create audio processing pipeline
      this.audioContext = new AudioContext({ sampleRate: TARGET_SAMPLE_RATE });
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);

      // ScriptProcessorNode for audio chunk processing
      // bufferSize must be a power of two: 256|512|1024|2048|4096|8192|16384
      const bufferSize = 2048; // ~128ms chunks at 16kHz
      this.processorNode = this.audioContext.createScriptProcessor(
        bufferSize,
        1,
        1
      );

      this.processorNode.onaudioprocess = (event) => {
        if (this.state !== "listening") return;
        const input = event.inputBuffer.getChannelData(0);
        this.processAudioChunk(new Float32Array(input));
      };

      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.audioContext.destination);

      // Connect to Deepgram
      const config: ASRConfig = {
        language: options?.language ?? "en-US",
        model: options?.model ?? "nova-3",
        interimResults: options?.interimResults ?? true,
        encoding: "linear16",
        sampleRate: TARGET_SAMPLE_RATE,
      };

      this.deepgram = new DeepgramAdapter({ ...config, apiKey: options?.apiKey });
      this.deepgram.connect({
        onInterimTranscript: (text) => {
          this.callback?.onInterimTranscript?.(text);
        },
        onFinalTranscript: (text) => {
          this.callback?.onFinalTranscript?.(text);
        },
        onError: (err) => {
          this.state = "error";
          this.callback?.onError?.(err);
        },
      });

      this.state = "listening";
    } catch (err) {
      this.state = "error";
      const error = err instanceof Error ? err : new Error("Failed to start ASR");
      callbacks.onError?.(error);
      throw error;
    }
  }

  private processAudioChunk(samples: Float32Array): void {
    // Resample if needed (AudioContext might be at different rate)
    const actualRate = this.audioContext?.sampleRate ?? TARGET_SAMPLE_RATE;
    const resampled = actualRate !== TARGET_SAMPLE_RATE
      ? resample(samples, actualRate, TARGET_SAMPLE_RATE)
      : samples;

    // Convert to Int16 PCM and send
    const int16 = float32ToInt16PCM(resampled);
    const arrayBuffer = new ArrayBuffer(int16.byteLength);
    new Int16Array(arrayBuffer).set(int16);
    this.deepgram?.sendAudio(arrayBuffer);
  }

  async stop(): Promise<void> {
    this.state = "stopping";

    // Send final close signal
    try {
      this.deepgram?.sendFinal();
    } catch {
      // Ignore errors during cleanup
    }

    // Clean up audio pipeline
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }

    // Disconnect Deepgram
    this.deepgram?.disconnect();
    this.deepgram = null;
    this.audioBuffer = [];
    this.state = "idle";
  }
}
