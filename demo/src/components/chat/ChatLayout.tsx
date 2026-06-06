"use client";

import { useState, useCallback, useMemo } from "react";
import { ChatList, type ChatMessage } from "./ChatList";
import { MicButton, type MicState } from "./MicButton";
import { ConnectionStatus } from "./ConnectionStatus";
import { TranscriptDisplay } from "./TranscriptDisplay";
import { useLiveKit } from "@/components/livekit/LiveKitProvider";
import { useConversation, type PipelineState } from "@/hooks/useConversation";

function micStateFromPipeline(state: PipelineState): MicState {
  switch (state) {
    case "asr_listening":
      return "listening";
    case "llm_thinking":
    case "tts_playing":
      return "processing";
    case "error":
      return "idle";
    default:
      return "idle";
  }
}

interface ChatLayoutProps {
  roomName: string;
  participantName: string;
  scenario?: string;
  cefrLevel?: string;
}

export function ChatLayout({
  roomName,
  participantName,
  scenario = "daily",
  cefrLevel = "B1",
}: ChatLayoutProps) {
  const { status, errorMessage } = useLiveKit();

  const pipelineConfig = useMemo(
    () => ({
      sessionId: roomName,
      userId: 1, // TODO: replace with actual user ID from auth
      cefrLevel,
      scenario,
      mode: "free_talk" as const,
    }),
    [roomName, cefrLevel, scenario]
  );

  const {
    state: pipelineState,
    messages: conversationMessages,
    interimTranscript,
    errorMessage: pipelineError,
    startListening,
    stopListening,
    sendText,
    endSession,
  } = useConversation(pipelineConfig);

  const micState = micStateFromPipeline(pipelineState);

  const handleMicClick = useCallback(async () => {
    if (pipelineState === "asr_listening") {
      await stopListening();
    } else if (pipelineState === "idle" || pipelineState === "error") {
      await startListening();
    }
  }, [pipelineState, startListening, stopListening]);

  // Map conversation messages to chat display format
  const chatMessages: ChatMessage[] = useMemo(
    () =>
      conversationMessages.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        isInterim: m.isInterim,
      })),
    [conversationMessages]
  );

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b">
        <h1 className="text-lg font-semibold">AI 英语外教</h1>
        <ConnectionStatus status={status} errorMessage={errorMessage} />
      </header>

      {/* Messages */}
      <main className="flex-1 min-h-0">
        <ChatList messages={chatMessages} className="h-full" />
      </main>

      {/* Interim Transcript */}
      <div className="px-4 py-2">
        <TranscriptDisplay
          text={interimTranscript}
          isListening={pipelineState === "asr_listening"}
        />
      </div>

      {/* Mic Button */}
      <footer className="flex justify-center py-4 border-t bg-background">
        <MicButton state={micState} onClick={handleMicClick} />
      </footer>
    </div>
  );
}
