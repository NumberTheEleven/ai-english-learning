"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, RotateCcw, TrendingUp } from "lucide-react";

interface SessionReportProps {
  scenario: string;
  cefrLevel: string;
  durationMinutes: number;
  messageCount: number;
  pronunciationScores?: {
    accuracy: number;
    fluency: number;
    completeness: number;
    overall: number;
  } | null;
  grammarErrors?: Array<{ errorType: string; count: number }> | null;
  onRestart: () => void;
  onBack: () => void;
  className?: string;
}

export function SessionReport({
  scenario,
  cefrLevel,
  durationMinutes,
  messageCount,
  pronunciationScores,
  grammarErrors,
  onRestart,
  onBack,
  className,
}: SessionReportProps) {
  const scenarioLabels: Record<string, string> = {
    ielts: "雅思口语",
    toefl: "托福口语",
    business: "商务英语",
    daily: "日常对话",
    interview: "求职面试",
    custom: "自定义场景",
  };

  return (
    <div className={cn("flex flex-col p-6 space-y-6 max-w-lg mx-auto", className)}>
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-semibold">会话报告</h1>
      </div>

      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle>概要</CardTitle>
          <CardDescription>
            {scenarioLabels[scenario] ?? "对话"} · CEFR {cefrLevel} · {durationMinutes} 分钟 · {messageCount} 条消息
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Pronunciation */}
      {pronunciationScores && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              发音评估
            </CardTitle>
          </CardHeader>
          <div className="px-6 pb-6 space-y-2">
            {[
              { label: "准确度", value: pronunciationScores.accuracy },
              { label: "流利度", value: pronunciationScores.fluency },
              { label: "完整度", value: pronunciationScores.completeness },
              { label: "综合分", value: pronunciationScores.overall },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground w-20">{item.label}</span>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${Math.min(100, item.value)}%` }}
                  />
                </div>
                <span className="text-sm font-medium w-10 text-right">{Math.round(item.value)}%</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Grammar */}
      {grammarErrors && grammarErrors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>语法薄弱点</CardTitle>
          </CardHeader>
          <div className="px-6 pb-6">
            <div className="space-y-2">
              {grammarErrors.map((e) => (
                <div key={e.errorType} className="flex items-center justify-between">
                  <span className="text-sm capitalize">{e.errorType.replace(/_/g, " ")}</span>
                  <span className="text-sm text-muted-foreground">{e.count} 个错误</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button onClick={onRestart} className="flex-1">
          <RotateCcw className="mr-2 h-4 w-4" />
          再练一次
        </Button>
        <Button onClick={onBack} variant="outline" className="flex-1">
          返回首页
        </Button>
      </div>
    </div>
  );
}
