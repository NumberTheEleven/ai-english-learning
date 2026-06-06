"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

interface GrammarErrorItem {
  errorType: string;
  count: number;
}

interface GrammarDistributionChartProps {
  data: GrammarErrorItem[];
  className?: string;
}

const ERROR_LABELS: Record<string, string> = {
  tense: "时态",
  article: "冠词",
  preposition: "介词",
  subject_verb_agreement: "主谓一致",
  plural: "复数",
  word_order: "语序",
  other: "其他",
};

export function GrammarDistributionChart({ data, className }: GrammarDistributionChartProps) {
  const chartData = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        label: ERROR_LABELS[d.errorType] ?? d.errorType,
      })),
    [data]
  );

  if (!data.length) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>语法错误分布</CardTitle>
        </CardHeader>
        <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
          暂无语法错误记录
        </div>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>语法错误分布</CardTitle>
      </CardHeader>
      <div className="h-64 px-2 pb-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11 }}
              stroke="var(--muted-foreground)"
            />
            <YAxis
              tick={{ fontSize: 12 }}
              stroke="var(--muted-foreground)"
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                fontSize: "12px",
              }}
            />
            <Bar
              dataKey="count"
              name="错误数"
              fill="var(--primary)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
