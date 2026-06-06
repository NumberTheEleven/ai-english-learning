import { useState, useRef, useCallback, useEffect } from "react";
import { WebSocketService } from "../services/websocket.service";
import { AudioCapture } from "../services/audio/capture";
import { TTSPlayback } from "../services/audio/playback";
import type { Correction } from "../types/api";
import type { TTSStreamMessage, TranscriptMessage, SessionEventMessage } from "../types/ws";

export type ChatStatus = "idle" | "connecting" | "ready" | "listening" | "processing" | "playing" | "error";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  isInterim?: boolean;
  corrections?: Correction[];
  timestamp: number;
}

export interface VoiceChatState {
  status: ChatStatus;
  messages: ChatMessage[];
  sessionId: number | null;
  currentPhase: string;
  aiRole: string;
}

export function useVoiceChat() {
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [currentPhase, setCurrentPhase] = useState("");
  const [aiRole, setAiRole] = useState("");

  const wsRef = useRef<WebSocketService | null>(null);
  const captureRef = useRef<AudioCapture | null>(null);
  const playbackRef = useRef<TTSPlayback | null>(null);
  const userTextRef = useRef("");
  const statusRef = useRef<ChatStatus>("idle");

  const updateStatus = useCallback((s: ChatStatus) => {
    statusRef.current = s;
    setStatus(s);
  }, []);

  const addMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => {
      const interimIdx = prev.findIndex((m) => m.isInterim && m.role === msg.role);
      if (interimIdx >= 0 && msg.isInterim) {
        const next = [...prev];
        next[interimIdx] = msg;
        return next;
      }
      if (interimIdx >= 0 && !msg.isInterim) {
        const next = [...prev];
        next[interimIdx] = msg;
        return next;
      }
      return [...prev, msg];
    });
  }, []);

  const startSession = useCallback(
    async (sid: number) => {
      setSessionId(sid);
      updateStatus("connecting");

      const ws = new WebSocketService();
      wsRef.current = ws;
      const capture = new AudioCapture();
      captureRef.current = capture;
      const playback = new TTSPlayback();
      playbackRef.current = playback;
      await playback.init();

      ws.onStatusChange = (s) => {
        if (s === "disconnected") updateStatus("error");
      };

      ws.on("connected", () => {
        updateStatus("ready");
      });

      ws.on("transcript", (msg: TranscriptMessage) => {
        if (msg.role === "user") {
          const chatMsg: ChatMessage = {
            id: `user-${msg.timestamp}`,
            role: "user",
            text: msg.text,
            isInterim: !msg.isFinal,
            timestamp: msg.timestamp,
          };

          if (msg.isFinal) {
            userTextRef.current = msg.text;
            updateStatus("processing");
          }
          addMessage(chatMsg);
        }
      });

      ws.on("tts_stream", (msg: TTSStreamMessage) => {
        if (statusRef.current === "processing") {
          updateStatus("playing");
        }
        playback.enqueue(msg.data, msg.isLast);

        if (msg.isLast) {
          addMessage({
            id: `ai-${msg.timestamp}`,
            role: "assistant",
            text: "",
            timestamp: msg.timestamp,
          });
        }
      });

      ws.on("session_event", (msg: SessionEventMessage) => {
        if (msg.event === "phase_change" && msg.data) {
          setCurrentPhase((msg.data as { phase: string }).phase || "");
          setAiRole((msg.data as { role: string }).role || "");
        }
        if (msg.event === "session_end") {
          updateStatus("idle");
        }
      });

      ws.on("error", () => {
        updateStatus("error");
      });

      playback.setStatusCallback((s) => {
        if (s === "ended" || s === "interrupted") {
          updateStatus("ready");
        }
      });

      ws.connect(sid);
    },
    [updateStatus, addMessage],
  );

  const startListening = useCallback(async () => {
    if (!captureRef.current || !wsRef.current) return;
    updateStatus("listening");

    await captureRef.current.start((base64) => {
      wsRef.current?.send({
        type: "audio_chunk",
        data: base64,
        timestamp: Date.now(),
        sampleRate: 16000,
      });
    });
  }, [updateStatus]);

  const stopListening = useCallback(() => {
    captureRef.current?.stop();
  }, []);

  const bargeIn = useCallback(() => {
    playbackRef.current?.interrupt();
    wsRef.current?.send({
      type: "barge_in",
      timestamp: Date.now(),
      reason: "manual_stop",
    });
    updateStatus("ready");
  }, [updateStatus]);

  const endSession = useCallback(() => {
    captureRef.current?.stop();
    playbackRef.current?.destroy();
    wsRef.current?.close();
    updateStatus("idle");
  }, [updateStatus]);

  useEffect(() => {
    return () => {
      captureRef.current?.stop();
      playbackRef.current?.destroy();
      wsRef.current?.close();
    };
  }, []);

  return {
    status,
    messages,
    sessionId,
    currentPhase,
    aiRole,
    startSession,
    startListening,
    stopListening,
    bargeIn,
    endSession,
  };
}
