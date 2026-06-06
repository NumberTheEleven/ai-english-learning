"use client";

import { cn } from "@/lib/utils";
import { Mic } from "lucide-react";

interface TranscriptDisplayProps {
  text: string;
  isListening: boolean;
  className?: string;
}

/**
 * Shows live interim transcript as the user speaks.
 * Floating display that updates in real-time with typing indicator when active.
 */
export function TranscriptDisplay({ text, isListening, className }: TranscriptDisplayProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/20 transition-all",
        isListening && "animate-pulse",
        !text && "opacity-40",
        className
      )}
    >
      <Mic
        className={cn(
          "h-4 w-4 shrink-0",
          isListening ? "text-red-500" : "text-muted-foreground"
        )}
      />
      <span
        className={cn(
          "text-sm",
          isListening && !text ? "text-muted-foreground italic" : "text-foreground"
        )}
      >
        {text || (isListening ? "正在听..." : "按下麦克风开始")}
      </span>
    </div>
  );
}
