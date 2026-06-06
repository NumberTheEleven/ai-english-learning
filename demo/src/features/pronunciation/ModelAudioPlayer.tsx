"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Play, Pause, RotateCcw } from "lucide-react";

export type ModelAudioState = "idle" | "playing" | "paused";

interface ModelAudioPlayerProps {
  state: ModelAudioState;
  label: string;
  onPlay: () => void;
  onPause: () => void;
  onReplay: () => void;
  className?: string;
}

export function ModelAudioPlayer({
  state,
  label,
  onPlay,
  onPause,
  onReplay,
  className,
}: ModelAudioPlayerProps) {
  const statusText =
    state === "idle" ? "点击播放" : state === "playing" ? "播放中..." : "已暂停";

  return (
    <div className={cn("flex items-center gap-3 rounded-xl border bg-card p-3", className)}>
      <Button
        size="icon"
        variant="outline"
        onClick={state === "playing" ? onPause : onPlay}
        aria-label={state === "playing" ? "暂停" : "播放示范发音"}
      >
        {state === "playing" ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
      </Button>

      <div className="flex-1">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground ml-2">{statusText}</span>
      </div>

      <Button
        size="icon"
        variant="ghost"
        onClick={onReplay}
        aria-label="重新播放"
      >
        <RotateCcw className="h-4 w-4" />
      </Button>
    </div>
  );
}
