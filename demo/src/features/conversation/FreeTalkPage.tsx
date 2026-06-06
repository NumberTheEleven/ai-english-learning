"use client";

import { useState, useCallback } from "react";
import { ScenarioSelector, type ScenarioId } from "./ScenarioSelector";
import { CEFRSelector, type CefrLevelId } from "./CEFRSelector";
import { CustomScenarioForm, type CustomScenarioConfig } from "./CustomScenarioForm";
import { SessionReport } from "./SessionReport";
import { ChatLayout } from "@/components/chat/ChatLayout";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Play } from "lucide-react";

type FreeTalkPhase = "setup" | "chat" | "report";

export function FreeTalkPage() {
  const [phase, setPhase] = useState<FreeTalkPhase>("setup");
  const [scenario, setScenario] = useState<ScenarioId>("daily");
  const [cefrLevel, setCefrLevel] = useState<CefrLevelId>("B1");
  const [customConfig, setCustomConfig] = useState<CustomScenarioConfig | null>(null);

  const roomName = `free-talk-${scenario}-${Date.now()}`;
  const participantName = `learner-${Math.random().toString(36).slice(2, 8)}`;

  const handleStart = useCallback(() => {
    setPhase("chat");
  }, []);

  const handleEnd = useCallback(() => {
    setPhase("report");
  }, []);

  const handleRestart = useCallback(() => {
    setPhase("setup");
  }, []);

  if (phase === "chat") {
    return (
      <div className="relative">
        <button
          onClick={handleEnd}
          className="absolute top-3 left-3 z-10 text-muted-foreground hover:text-foreground p-1"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <ChatLayout
          roomName={roomName}
          participantName={participantName}
          scenario={scenario}
          cefrLevel={cefrLevel}
        />
      </div>
    );
  }

  if (phase === "report") {
    return (
      <SessionReport
        scenario={scenario}
        cefrLevel={cefrLevel}
        durationMinutes={0}
        messageCount={0}
        onRestart={handleRestart}
        onBack={() => setPhase("setup")}
      />
    );
  }

  // Setup phase
  return (
    <div className="flex flex-col max-w-lg mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">自由对话</h1>

      <ScenarioSelector value={scenario} onChange={setScenario} />

      <CEFRSelector value={cefrLevel} onChange={setCefrLevel} />

      {scenario === "custom" && (
        <CustomScenarioForm
          onSubmit={setCustomConfig}
          className="border-t pt-4 mt-2"
        />
      )}

      <Button onClick={handleStart} size="lg" className="w-full mt-4">
        <Play className="mr-2 h-5 w-5" />
        开始对话
      </Button>
    </div>
  );
}
