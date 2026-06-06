"use client";

import { cn } from "@/lib/utils";
import { SCENARIOS } from "@/lib/agents/prompts/scenarios";

export type ScenarioId = string;

interface ScenarioSelectorProps {
  value: ScenarioId;
  onChange: (scenario: ScenarioId) => void;
  className?: string;
}

export function ScenarioSelector({ value, onChange, className }: ScenarioSelectorProps) {
  const scenarios = Object.values(SCENARIOS);

  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium text-foreground">练习场景</label>
      <div className="grid grid-cols-2 gap-2">
        {scenarios.map((s) => (
          <button
            key={s.id}
            onClick={() => onChange(s.id)}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-all text-left",
              value === s.id
                ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                : "border-border hover:bg-muted text-muted-foreground hover:text-foreground"
            )}
          >
            <span className="text-lg">{s.emoji}</span>
            <div>
              <div className="font-medium text-foreground">{s.labelCn || s.label}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
