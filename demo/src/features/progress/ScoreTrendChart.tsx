"use client";

import { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

interface ScoreDataPoint {
  date: string;
  accuracy: number;
  fluency: number;
  completeness: number;
  overall: number;
}

interface ScoreTrendChartProps {
  data: ScoreDataPoint[];
  className?: string;
}

export function ScoreTrendChart({ data, className }: ScoreTrendChartProps) {
  const chartData = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        date: new Date(d.date).toLocaleDateString("zh-CN", {
          month: "short",
          day: "numeric",
        }),
      })),
    [data]
  );

  // Show skeleton if no data
  if (!data.length) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>发音趋势</CardTitle>
        </CardHeader>
        <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
          完成几次练习后即可看到你的进步趋势
        </div>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>发音趋势</CardTitle>
      </CardHeader>
      <div className="h-64 px-2 pb-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12 }}
              stroke="var(--muted-foreground)"
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 12 }}
              stroke="var(--muted-foreground)"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                fontSize: "12px",
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="overall"
              name="综合分"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="accuracy"
              name="准确度"
              stroke="#22c55e"
              strokeWidth={1.5}
              dot={{ r: 2 }}
            />
            <Line
              type="monotone"
              dataKey="fluency"
              name="流利度"
              stroke="#3b82f6"
              strokeWidth={1.5}
              dot={{ r: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
