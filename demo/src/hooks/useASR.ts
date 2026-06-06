"use client";

import { useState, useCallback, useRef } from "react";
import { ASRStream, type ASRSessionState, type ASROptions } from "@/lib/pipeline/asr-stream";

export type { ASRSessionState };

interface UseASROptions extends ASROptions {
  /** Auto-start ASR when the hook mounts */
  autoStart?: boolean;
}

interface UseASRReturn {
  status: ASRSessionState;
  interimTranscript: string;
  finalTranscripts: string[];
  errorMessage: string | null;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  /** Most recent finalized transcript (shorthand) */
  lastFinal: string;
}

export function useASR(options?: UseASROptions): UseASRReturn {
  const [status, setStatus] = useState<ASRSessionState>("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [finalTranscripts, setFinalTranscripts] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const asrRef = useRef<ASRStream | null>(null);
  const finalRef = useRef<string[]>([]);

  const start = useCallback(async () => {
    if (asrRef.current?.currentState === "listening") return;

    const asr = new ASRStream();
    asrRef.current = asr;

    try {
      setStatus("connecting");
      setErrorMessage(null);
      setInterimTranscript("");

      await asr.start(
        {
          onInterimTranscript: (text) => {
            setInterimTranscript(text);
          },
          onFinalTranscript: (text) => {
            const trimmed = text.trim();
            if (trimmed) {
              finalRef.current = [...finalRef.current, trimmed];
              setFinalTranscripts(finalRef.current);
              setInterimTranscript("");
            }
          },
          onError: (err) => {
            setStatus("error");
            setErrorMessage(err.message);
          },
        },
        {
          language: options?.language,
          model: options?.model,
          interimResults: options?.interimResults ?? true,
        }
      );

      setStatus("listening");
    } catch (err) {
      const message = err instanceof Error ? err.message : "ASR start failed";
      setStatus("error");
      setErrorMessage(message);
    }
  }, [options?.language, options?.model, options?.interimResults]);

  const stop = useCallback(async () => {
    if (!asrRef.current) return;

    try {
      setStatus("stopping");
      await asrRef.current.stop();
    } catch (err) {
      const message = err instanceof Error ? err.message : "ASR stop failed";
      setErrorMessage(message);
    } finally {
      setStatus("idle");
      asrRef.current = null;
    }
  }, []);

  return {
    status,
    interimTranscript,
    finalTranscripts,
    errorMessage,
    start,
    stop,
    lastFinal: finalRef.current[finalRef.current.length - 1] ?? "",
  };
}
