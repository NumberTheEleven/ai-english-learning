import { ASRStream, type ASRSessionState, type ASROptions } from "./asr-stream";
import { TTSStream, type TTSPlaybackState } from "./tts-stream";
import { getConversationFallback } from "./error-handler";

export type PipelineState =
  | "idle"
  | "asr_listening"
  | "llm_thinking"
  | "tts_playing"
  | "error";

export interface PipelineCallbacks {
  onStateChange?: (state: PipelineState) => void;
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  onAIResponse?: (text: string) => void;
  onError?: (stage: string, message: string) => void;
  onComplete?: () => void;
}

export interface PipelineConfig {
  sessionId: string;
  userId: number;
  cefrLevel: string;
  scenario: string;
  mode: "free_talk" | "pronunciation";
  ttsSpeed?: "slowest" | "slow" | "normal" | "fast" | "fastest";
}

export class E2EPipeline {
  private asr: ASRStream | null = null;
  private tts: TTSStream | null = null;
  private config: PipelineConfig;
  private callbacks: PipelineCallbacks;
  private state: PipelineState = "idle";
  private cancelFlag = false;

  constructor(config: PipelineConfig, callbacks?: PipelineCallbacks) {
    this.config = config;
    this.callbacks = callbacks ?? {};
  }

  get currentState(): PipelineState {
    return this.state;
  }

  async start(): Promise<void> {
    this.cancelFlag = false;
    this.state = "asr_listening";
    this.callbacks.onStateChange?.("asr_listening");

    this.asr = new ASRStream();
    await this.asr.start(
      {
        onInterimTranscript: (text) => {
          this.callbacks.onInterimTranscript?.(text);
        },
        onFinalTranscript: async (text) => {
          if (this.cancelFlag) return;
          this.callbacks.onFinalTranscript?.(text);
          await this.processTranscript(text);
        },
        onError: (err) => {
          this.callbacks.onError?.("asr", err.message);
        },
      },
      { language: "en-US" }
    );
  }

  private async processTranscript(transcript: string): Promise<void> {
    if (!transcript.trim()) return;

    this.state = "llm_thinking";
    this.callbacks.onStateChange?.("llm_thinking");

    try {
      // Call server-side API route (keeps API keys on server, LangChain in Node.js)
      const response = await fetch("/api/conversation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": String(this.config.userId),
        },
        body: JSON.stringify({
          sessionId: this.config.sessionId,
          transcriptText: transcript,
          isFinalTranscript: true,
          mode: this.config.mode,
          scenario: this.config.scenario,
          cefrLevel: this.config.cefrLevel,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      const aiText = (data.aiResponseText as string) || getConversationFallback();
      this.callbacks.onAIResponse?.(aiText);
      await this.speakResponse(aiText);
    } catch {
      const fallback = getConversationFallback();
      this.callbacks.onAIResponse?.(fallback);
      await this.speakResponse(fallback);
    }
  }

  private async speakResponse(text: string): Promise<void> {
    if (this.cancelFlag) return;

    this.state = "tts_playing";
    this.callbacks.onStateChange?.("tts_playing");

    this.tts = new TTSStream(
      {
        speed: this.config.ttsSpeed ?? "normal",
      },
      {
        onStateChange: (ttsState) => {
          if (ttsState === "ended" || ttsState === "cancelled") {
            if (!this.cancelFlag) {
              this.callbacks.onComplete?.();
              this.state = "asr_listening";
              this.callbacks.onStateChange?.("asr_listening");
            }
          }
        },
        onError: (err) => {
          this.callbacks.onError?.("tts", err.message);
          this.callbacks.onComplete?.();
        },
      }
    );

    try {
      await this.tts.speak(text);
    } catch (err) {
      this.callbacks.onError?.("tts", (err as Error).message);
    }
  }

  async stop(): Promise<void> {
    this.cancelFlag = true;
    this.tts?.cancel();
    await this.asr?.stop();
    this.state = "idle";
  }

  async sendText(text: string): Promise<void> {
    await this.processTranscript(text);
  }

  async completeSession(): Promise<void> {
    try {
      await fetch("/api/conversation?sessionId=" + encodeURIComponent(this.config.sessionId), {
        method: "DELETE",
        headers: {
          "x-user-id": String(this.config.userId),
        },
      });
    } catch {
      // Session completion is best-effort
    }
  }
}
