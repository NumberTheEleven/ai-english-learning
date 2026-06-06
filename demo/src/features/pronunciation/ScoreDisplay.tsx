"use client";

import { cn } from "@/lib/utils";

interface ScoreDisplayProps {
  label: string;
  score: number;
  color?: string;
  className?: string;
}

function scoreColor(score: number): string {
  if (score >= 80) return "bg-green-500";
  if (score >= 60) return "bg-yellow-500";
  return "bg-red-500";
}

export function ScoreDisplay({ label, score, className }: ScoreDisplayProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="text-sm text-muted-foreground w-32">{label}</span>
      <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", scoreColor(score))}
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>
      <span className="text-sm font-mono font-medium w-10 text-right">
        {Math.round(score)}
      </span>
    </div>
  );
}

interface OverallScoreProps {
  accuracy: number;
  fluency: number;
  completeness: number;
  prosody: number;
  overall: number;
  className?: string;
}

export function OverallScoreCard({
  accuracy,
  fluency,
  completeness,
  prosody,
  overall,
  className,
}: OverallScoreProps) {
  return (
    <div className={cn("rounded-xl border bg-card p-4 space-y-3", className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">发音得分</span>
        <span className="text-2xl font-bold">{Math.round(overall)}</span>
      </div>
      <div className="space-y-2">
        <ScoreDisplay label="准确度" score={accuracy} />
        <ScoreDisplay label="流利度" score={fluency} />
        <ScoreDisplay label="完整度" score={completeness} />
        <ScoreDisplay label="韵律" score={prosody} />
      </div>
    </div>
  );
}
