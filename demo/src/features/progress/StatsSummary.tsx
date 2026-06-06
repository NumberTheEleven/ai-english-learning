"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Mic, MessageCircle, Clock, Target } from "lucide-react";

interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub?: string;
  className?: string;
}

function StatCard({ icon: Icon, label, value, sub, className }: StatCardProps) {
  return (
    <Card className={cn("p-4", className)}>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <div className="text-2xl font-bold">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
          {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
        </div>
      </div>
    </Card>
  );
}

interface StatsSummaryProps {
  totalSessions: number;
  totalMinutes: number;
  avgPronunciationScore: number;
  currentCefrLevel: string;
  className?: string;
}

export function StatsSummary({
  totalSessions,
  totalMinutes,
  avgPronunciationScore,
  currentCefrLevel,
  className,
}: StatsSummaryProps) {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const timeDisplay = hours > 0 ? `${hours}小时 ${mins}分钟` : `${mins}分钟`;

  return (
    <div className={cn("grid grid-cols-2 gap-3", className)}>
      <StatCard
        icon={MessageCircle}
        label="练习次数"
        value={totalSessions}
      />
      <StatCard
        icon={Clock}
        label="练习时长"
        value={timeDisplay}
      />
      <StatCard
        icon={Mic}
        label="平均发音分"
        value={`${Math.round(avgPronunciationScore)}%`}
      />
      <StatCard
        icon={Target}
        label="CEFR 等级"
        value={currentCefrLevel}
      />
    </div>
  );
}
