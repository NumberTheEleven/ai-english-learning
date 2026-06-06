"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Settings2 } from "lucide-react";

export interface CustomScenarioConfig {
  topic: string;
  role: string;
  objective: string;
}

interface CustomScenarioFormProps {
  onSubmit: (config: CustomScenarioConfig) => void;
  className?: string;
}

export function CustomScenarioForm({ onSubmit, className }: CustomScenarioFormProps) {
  const [topic, setTopic] = useState("");
  const [role, setRole] = useState("");
  const [objective, setObjective] = useState("");

  const handleSubmit = () => {
    if (topic.trim() || role.trim() || objective.trim()) {
      onSubmit({ topic: topic.trim(), role: role.trim(), objective: objective.trim() });
    }
  };

  return (
    <div className={className}>
      <div className="flex items-center gap-2 mb-3">
        <Settings2 className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">自定义场景</span>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground">话题</label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="例如：点咖啡、求职面试..."
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div>
          <label className="text-xs text-muted-foreground">角色</label>
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="例如：咖啡师、面试官、导游..."
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div>
          <label className="text-xs text-muted-foreground">学习目标</label>
          <input
            type="text"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="例如：练习礼貌请求、提升流利度..."
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <Button
          onClick={handleSubmit}
          disabled={!topic.trim() && !role.trim() && !objective.trim()}
          className="w-full"
          variant="secondary"
        >
          应用自定义场景
        </Button>
      </div>
    </div>
  );
}
