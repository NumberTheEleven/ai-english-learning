"use client";

import { useState, useCallback, useRef } from "react";
import { TTSStream, type TTSPlaybackState } from "@/lib/pipeline/tts-stream";
import type { TTSConfig } from "@/lib/adapters/types";

export type { TTSPlaybackState };

interface UseTTSReturn {
  state: TTSPlaybackState;
  errorMessage: string | null;
  speak: (text: string) => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

export function useTTS(config?: TTSConfig & { apiKey?: string }): UseTTSReturn {
  const [state, setState] = useState<TTSPlaybackState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const ttsRef = useRef<TTSStream | null>(null);

  const speak = useCallback(
    async (text: string) => {
      // Cancel any ongoing playback
      ttsRef.current?.cancel();

      const tts = new TTSStream(config, {
        onStateChange: (s) => {
          setState(s);
          if (s === "idle" || s === "ended") {
            setErrorMessage(null);
          }
        },
        onError: (err) => {
          setErrorMessage(err.message);
        },
      });

      ttsRef.current = tts;

      try {
        await tts.speak(text);
      } catch (err) {
        const message = err instanceof Error ? err.message : "TTS playback failed";
        setErrorMessage(message);
      }
    },
    [config]
  );

  const cancel = useCallback(() => {
    ttsRef.current?.cancel();
  }, []);

  const reset = useCallback(() => {
    ttsRef.current?.reset();
    setState("idle");
    setErrorMessage(null);
  }, []);

  return { state, errorMessage, speak, cancel, reset };
}
