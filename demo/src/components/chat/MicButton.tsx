"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type MicState = "idle" | "listening" | "processing" | "disabled";

interface MicButtonProps {
  state: MicState;
  onClick: () => void;
  className?: string;
}

const stateConfig: Record<MicState, { label: string; className: string }> = {
  idle: {
    label: "开始对话",
    className: "bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700",
  },
  listening: {
    label: "录音中...",
    className: "bg-gradient-to-r from-red-500 to-red-600 animate-pulse",
  },
  processing: {
    label: "处理中...",
    className: "bg-gradient-to-r from-amber-500 to-amber-600",
  },
  disabled: {
    label: "AI 回复中",
    className: "bg-gray-400 cursor-not-allowed",
  },
};

export function MicButton({ state, onClick, className }: MicButtonProps) {
  const config = stateConfig[state];
  const isDisabled = state === "disabled";

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <Button
        size="lg"
        onClick={onClick}
        disabled={isDisabled}
        className={cn(
          "h-16 w-16 rounded-full shadow-lg transition-all duration-300",
          config.className
        )}
        aria-label={config.label}
      >
        <MicIcon state={state} />
      </Button>
      <span className="text-xs text-muted-foreground">{config.label}</span>
    </div>
  );
}

function MicIcon({ state }: { state: MicState }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={state === "listening" ? "animate-pulse" : ""}
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}
