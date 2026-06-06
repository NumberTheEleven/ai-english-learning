"use client";

import { cn } from "@/lib/utils";
import { CEFR_LEVELS } from "@/lib/agents/prompts/cefr-levels";

export type CefrLevelId = string;

interface CEFRSelectorProps {
  value: CefrLevelId;
  onChange: (level: CefrLevelId) => void;
  className?: string;
}

export function CEFRSelector({ value, onChange, className }: CEFRSelectorProps) {
  const levels = Object.values(CEFR_LEVELS);

  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium text-foreground">你的英语水平</label>
      <div className="flex gap-1">
        {levels.map((l) => (
          <button
            key={l.level}
            onClick={() => onChange(l.level)}
            className={cn(
              "flex-1 rounded-lg border px-2 py-2 text-sm font-medium transition-all",
              value === l.level
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-muted text-muted-foreground hover:text-foreground"
            )}
          >
            {l.level}
          </button>
        ))}
      </div>
      {value && (
        <p className="text-xs text-muted-foreground">
          {CEFR_LEVELS[value]?.label} — {CEFR_LEVELS[value]?.sentenceLength}
        </p>
      )}
    </div>
  );
}
