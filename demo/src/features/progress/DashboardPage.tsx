"use client";

import { StatsSummary } from "./StatsSummary";
import { ScoreTrendChart } from "./ScoreTrendChart";
import { GrammarDistributionChart } from "./GrammarDistributionChart";
import { CEFRIndicator } from "./CEFRIndicator";
import { Button } from "@/components/ui/button";
import { ArrowLeft, TrendingUp } from "lucide-react";
import Link from "next/link";

// Static demo data — will be replaced with DB queries
const DEMO_TREND = [
  { date: "2026-05-20", accuracy: 62, fluency: 70, completeness: 80, overall: 68 },
  { date: "2026-05-22", accuracy: 65, fluency: 72, completeness: 82, overall: 71 },
  { date: "2026-05-24", accuracy: 70, fluency: 75, completeness: 85, overall: 74 },
  { date: "2026-05-26", accuracy: 72, fluency: 78, completeness: 87, overall: 77 },
  { date: "2026-05-28", accuracy: 78, fluency: 82, completeness: 90, overall: 81 },
];

const DEMO_GRAMMAR = [
  { errorType: "tense", count: 12 },
  { errorType: "article", count: 18 },
  { errorType: "preposition", count: 8 },
  { errorType: "subject_verb_agreement", count: 5 },
  { errorType: "plural", count: 7 },
  { errorType: "word_order", count: 3 },
];

export function DashboardPage() {
  return (
    <div className="flex flex-col max-w-2xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold">学习进度</h1>
          <p className="text-sm text-muted-foreground">追踪你的英语提升轨迹</p>
        </div>
      </div>

      {/* Stats overview */}
      <StatsSummary
        totalSessions={8}
        totalMinutes={45}
        avgPronunciationScore={74}
        currentCefrLevel="B1"
      />

      {/* CEFR indicator */}
      <CEFRIndicator
        currentLevel="B1"
        startedAt="2026-04-15"
      />

      {/* Score trend */}
      <ScoreTrendChart data={DEMO_TREND} />

      {/* Grammar distribution */}
      <GrammarDistributionChart data={DEMO_GRAMMAR} />

      {/* Bottom CTA */}
      <div className="flex gap-2 pb-8">
        <Link href="/chat" className="flex-1">
          <Button size="lg" className="w-full">
            <TrendingUp className="mr-2 h-4 w-4" />
            继续练习
          </Button>
        </Link>
      </div>
    </div>
  );
}
