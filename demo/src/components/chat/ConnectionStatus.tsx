"use client";

import type { RoomConnectionStatus } from "@/hooks/useLiveKitRoom";

const statusConfig: Record<
  RoomConnectionStatus,
  { color: string; label: string; dotClass: string }
> = {
  disconnected: {
    color: "text-gray-400",
    label: "未连接",
    dotClass: "bg-gray-400",
  },
  connecting: {
    color: "text-yellow-500",
    label: "连接中...",
    dotClass: "bg-yellow-500 animate-pulse",
  },
  connected: {
    color: "text-green-500",
    label: "已连接",
    dotClass: "bg-green-500",
  },
  reconnecting: {
    color: "text-yellow-500",
    label: "重连中...",
    dotClass: "bg-yellow-500 animate-pulse",
  },
  error: {
    color: "text-red-500",
    label: "连接失败",
    dotClass: "bg-red-500",
  },
};

interface ConnectionStatusProps {
  status: RoomConnectionStatus;
  errorMessage?: string | null;
}

export function ConnectionStatus({ status, errorMessage }: ConnectionStatusProps) {
  const config = statusConfig[status];

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1.5">
        <span className={cn("inline-block h-2 w-2 rounded-full", config.dotClass)} />
        <span className={cn("text-xs font-medium", config.color)}>{config.label}</span>
      </div>
      {errorMessage && status === "error" && (
        <span className="text-xs text-red-400 truncate max-w-[200px]">{errorMessage}</span>
      )}
    </div>
  );
}

function cn(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
