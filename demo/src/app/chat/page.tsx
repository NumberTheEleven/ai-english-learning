"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { ChatLayout } from "@/components/chat/ChatLayout";

function ChatPageInner() {
  const searchParams = useSearchParams();
  const scenario = searchParams.get("scenario") ?? "daily";

  const roomName = useMemo(
    () => `english-chat-${scenario}-${Date.now()}`,
    [scenario]
  );
  const participantName = useMemo(
    () => `learner-${Math.random().toString(36).slice(2, 8)}`,
    []
  );

  return <ChatLayout roomName={roomName} participantName={participantName} />;
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-screen">
          <div className="text-muted-foreground">加载中...</div>
        </div>
      }
    >
      <ChatPageInner />
    </Suspense>
  );
}
