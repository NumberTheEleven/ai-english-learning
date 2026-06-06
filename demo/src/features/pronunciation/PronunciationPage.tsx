"use client";

import { useState, useCallback } from "react";
import { DifficultySelector, type Difficulty } from "./DifficultySelector";
import { OverallScoreCard } from "./ScoreDisplay";
import { PhonemeHighlight, PhonemeErrorList } from "./PhonemeHighlight";
import { ModelAudioPlayer, type ModelAudioState } from "./ModelAudioPlayer";
import { MicButton, type MicState } from "@/components/chat/MicButton";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

type PronunciationPhase = "setup" | "practice" | "feedback";

export function PronunciationPage() {
  const [phase, setPhase] = useState<PronunciationPhase>("setup");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [micState, setMicState] = useState<MicState>("idle");
  const [modelAudioState, setModelAudioState] = useState<ModelAudioState>("idle");

  // Mock data for feedback display
  const [scores] = useState({
    accuracy: 78,
    fluency: 85,
    completeness: 92,
    prosody: 70,
    overall: 81,
  });

  const [errors] = useState([
    { phonemeExpected: "θ", phonemeActual: "s", word: "think", confidence: 0.65 },
    { phonemeExpected: "ɪ", phonemeActual: "i:", word: "ship", confidence: 0.72 },
  ]);

  const handleMicClick = useCallback(() => {
    if (micState === "idle") {
      setMicState("listening");
      setPhase("practice");
    } else if (micState === "listening") {
      setMicState("processing");
      setTimeout(() => {
        setMicState("idle");
        setPhase("feedback");
      }, 1500);
    }
  }, [micState]);

  if (phase === "feedback") {
    return (
      <div className="flex flex-col max-w-lg mx-auto p-6 space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setPhase("setup")} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-semibold">发音结果</h1>
        </div>

        <OverallScoreCard
          accuracy={scores.accuracy}
          fluency={scores.fluency}
          completeness={scores.completeness}
          prosody={scores.prosody}
          overall={scores.overall}
        />

        <PhonemeHighlight
          sentence="I think the ship will arrive soon."
          errors={errors}
        />

        <PhonemeErrorList errors={errors} />

        <div className="flex gap-2">
          <Button onClick={() => { setPhase("practice"); setMicState("listening"); }} className="flex-1">
            再试一次
          </Button>
          <Button variant="outline" onClick={() => setPhase("setup")} className="flex-1">
            更改设置
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "practice") {
    return (
      <div className="flex flex-col h-screen max-w-lg mx-auto">
        <header className="flex items-center gap-3 px-4 py-3 border-b">
          <button onClick={() => setPhase("setup")} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-sm font-semibold">发音练习</h1>
            <p className="text-xs text-muted-foreground">{difficulty === "easy" ? "简单" : difficulty === "medium" ? "中等" : "困难"} 模式</p>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center px-6 space-y-6">
          <ModelAudioPlayer
            state={modelAudioState}
            label="听示范发音"
            onPlay={() => setModelAudioState("playing")}
            onPause={() => setModelAudioState("paused")}
            onReplay={() => setModelAudioState("playing")}
          />

          <p className="text-lg text-center font-medium">
            &ldquo;I think the ship will arrive soon.&rdquo;
          </p>

          <p className="text-sm text-muted-foreground text-center">
            先听示范发音，然后按下麦克风按钮，跟读句子。
          </p>
        </main>

        <footer className="flex justify-center py-6 border-t bg-background">
          <MicButton state={micState} onClick={handleMicClick} />
        </footer>
      </div>
    );
  }

  // Setup phase
  return (
    <div className="flex flex-col max-w-lg mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">发音练习</h1>
      <p className="text-muted-foreground">
        通过 AI 反馈练习发音。先听示范发音，跟读后获得音素级别的评分。
      </p>

      <DifficultySelector value={difficulty} onChange={setDifficulty} />

      <Button onClick={() => { setPhase("practice"); setMicState("idle"); }} size="lg" className="w-full mt-4">
        开始练习
      </Button>
    </div>
  );
}
