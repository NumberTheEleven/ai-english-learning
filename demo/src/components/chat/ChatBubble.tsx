"use client";

import { cn } from "@/lib/utils";

interface ChatBubbleProps {
  role: "user" | "assistant";
  text: string;
  isInterim?: boolean;
  highlightedWord?: string | null;
}

export function ChatBubble({ role, text, isInterim = false, highlightedWord }: ChatBubbleProps) {
  const isUser = role === "user";

  if (!text) return null;

  return (
    <div className={cn("flex w-full mb-4", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser
            ? cn(
                "bg-primary text-primary-foreground rounded-br-md",
                isInterim && "opacity-60 italic"
              )
            : "bg-muted text-foreground rounded-bl-md"
        )}
      >
        {highlightedWord ? (
          <HighlightedText text={text} highlightWord={highlightedWord} />
        ) : (
          <span>{text}</span>
        )}
      </div>
    </div>
  );
}

function HighlightedText({ text, highlightWord }: { text: string; highlightWord: string }) {
  if (!highlightWord) return <span>{text}</span>;

  const parts = text.split(new RegExp(`(${highlightWord})`, "gi"));
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === highlightWord.toLowerCase() ? (
          <mark key={i} className="bg-yellow-300 text-black rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
}
