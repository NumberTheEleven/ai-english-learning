"use client";

import { cn } from "@/lib/utils";

export type Difficulty = "easy" | "medium" | "hard";

interface DifficultySelectorProps {
  value: Difficulty;
  onChange: (d: Difficulty) => void;
  className?: string;
}

const DIFFICULTY_OPTIONS: Array<{
  id: Difficulty;
  label: string;
  description: string;
}> = [
  {
    id: "easy",
    label: "简单",
    description: "短词、常见发音",
  },
  {
    id: "medium",
    label: "中等",
    description: "完整句子、多样音素",
  },
  {
    id: "hard",
    label: "困难",
    description: "复杂句子、挑战性发音",
  },
];

export function DifficultySelector({ value, onChange, className }: DifficultySelectorProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium text-foreground">难度</label>
      <div className="flex gap-2">
        {DIFFICULTY_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            onClick={() => onChange(opt.id)}
            className={cn(
              "flex-1 rounded-lg border px-3 py-3 text-left transition-all",
              value === opt.id
                ? "border-primary bg-primary/10 ring-1 ring-primary"
                : "border-border hover:bg-muted"
            )}
          >
            <div className="text-sm font-medium">{opt.label}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{opt.description}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
