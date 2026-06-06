"use client";

import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1"] as const;
type CefrLevel = (typeof CEFR_ORDER)[number];

interface CEFRIndicatorProps {
  currentLevel: string;
  startedAt: string; // ISO date
  className?: string;
}

export function CEFRIndicator({ currentLevel, startedAt, className }: CEFRIndicatorProps) {
  const currentIndex = CEFR_ORDER.indexOf(currentLevel as CefrLevel) ?? 2;

  const monthsSinceStart = Math.max(
    1,
    Math.floor(
      (Date.now() - new Date(startedAt).getTime()) / (1000 * 60 * 60 * 24 * 30)
    )
  );

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>CEFR 进度</CardTitle>
        <CardDescription>
          已学习 {monthsSinceStart} 个月
        </CardDescription>
      </CardHeader>
      <div className="px-6 pb-6">
        {/* Level bar */}
        <div className="flex items-center gap-1">
          {CEFR_ORDER.map((level, i) => (
            <div key={level} className="flex-1 flex flex-col items-center gap-1">
              <div
                className={cn(
                  "w-full h-2 rounded-full",
                  i <= currentIndex
                    ? i === currentIndex
                      ? "bg-primary"
                      : "bg-primary/50"
                    : "bg-muted"
                )}
              />
              <span
                className={cn(
                  "text-xs font-medium mt-1",
                  i === currentIndex
                    ? "text-primary"
                    : i < currentIndex
                      ? "text-primary/60"
                      : "text-muted-foreground"
                )}
              >
                {level}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
