"use client";

import { useEffect, useRef } from "react";
import { ChatBubble } from "./ChatBubble";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  isInterim?: boolean;
  highlightedWord?: string | null;
}

interface ChatListProps {
  messages: ChatMessage[];
  className?: string;
}

export function ChatList({ messages, className }: ChatListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-8">
        <div className="text-4xl mb-4">🎤</div>
        <p className="text-lg font-medium mb-2">开始你的英语对话</p>
        <p className="text-sm">选择场景并点击麦克风按钮开始练习</p>
      </div>
    );
  }

  return (
    <ScrollArea className={className}>
      <div className="flex flex-col px-4 py-2">
        {messages.map((msg) => (
          <ChatBubble
            key={msg.id}
            role={msg.role}
            text={msg.text}
            isInterim={msg.isInterim}
            highlightedWord={msg.highlightedWord}
          />
        ))}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
