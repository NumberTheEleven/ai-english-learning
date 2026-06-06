"use client";

import { useState, useCallback, useRef } from "react";
import { E2EPipeline, type PipelineState, type PipelineConfig } from "@/lib/pipeline/e2e-pipeline";

export type { PipelineState };

interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  isInterim?: boolean;
}

interface UseConversationReturn {
  state: PipelineState;
  messages: ConversationMessage[];
  interimTranscript: string;
  errorMessage: string | null;
  startListening: () => Promise<void>;
  stopListening: () => Promise<void>;
  sendText: (text: string) => void;
  endSession: () => Promise<void>;
}

let globalMsgId = 0;

export function useConversation(config: PipelineConfig): UseConversationReturn {
  const [state, setState] = useState<PipelineState>("idle");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pipelineRef = useRef<E2EPipeline | null>(null);
  const msgIdRef = useRef(0);

  const addMessage = useCallback((role: "user" | "assistant", text: string, isInterim = false) => {
    const id = `msg-${globalMsgId++}`;
    setMessages((prev) => {
      if (isInterim) {
        const lastIdx = prev.length - 1;
        if (lastIdx >= 0 && prev[lastIdx].role === role && prev[lastIdx].isInterim) {
          const updated = [...prev];
          updated[lastIdx] = { id, role, text, isInterim };
          return updated;
        }
      }
      if (!isInterim) {
        const lastIdx = prev.length - 1;
        if (lastIdx >= 0 && prev[lastIdx].role === role && prev[lastIdx].isInterim) {
          const updated = [...prev];
          updated[lastIdx] = { ...updated[lastIdx], text, isInterim: false };
          return updated;
        }
      }
      return [...prev, { id, role, text, isInterim }];
    });
  }, []);

  const startListening = useCallback(async () => {
    setErrorMessage(null);

    const pipeline = new E2EPipeline(config, {
      onStateChange: (s) => setState(s),
      onInterimTranscript: (text) => setInterimTranscript(text),
      onFinalTranscript: (text) => {
        setInterimTranscript("");
        addMessage("user", text);
      },
      onAIResponse: (text) => {
        addMessage("assistant", text);
      },
      onError: (stage, msg) => {
        setErrorMessage(`[${stage}] ${msg}`);
      },
    });

    pipelineRef.current = pipeline;
    await pipeline.start();
  }, [config, addMessage]);

  const stopListening = useCallback(async () => {
    await pipelineRef.current?.stop();
    setState("idle");
  }, []);

  const sendText = useCallback((text: string) => {
    addMessage("user", text);
    pipelineRef.current?.sendText(text);
  }, [addMessage]);

  const endSession = useCallback(async () => {
    await pipelineRef.current?.completeSession();
    await pipelineRef.current?.stop();
    setState("idle");
  }, []);

  return {
    state,
    messages,
    interimTranscript,
    errorMessage,
    startListening,
    stopListening,
    sendText,
    endSession,
  };
}
