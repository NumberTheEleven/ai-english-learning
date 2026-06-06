"use client";

import { cn } from "@/lib/utils";

interface PhonemeError {
  phonemeExpected: string;
  phonemeActual: string;
  word: string;
  confidence: number;
}

interface PhonemeHighlightProps {
  sentence: string;
  errors: PhonemeError[];
  className?: string;
}

export function PhonemeHighlight({ sentence, errors, className }: PhonemeHighlightProps) {
  const errorWords = new Set(errors.map((e) => e.word.toLowerCase()));

  // Split sentence preserving punctuation and spaces
  const words = sentence.split(/(\s+)/).filter(Boolean);

  return (
    <div className={cn("text-lg leading-relaxed", className)}>
      {words.map((token, i) => {
        const isWhitespace = /^\s+$/.test(token);
        if (isWhitespace) return <span key={i}>{token}</span>;

        const cleanWord = token.replace(/[^a-zA-Z']/g, "");
        const isError = errorWords.has(cleanWord.toLowerCase());

        return (
          <span
            key={i}
            className={cn(
              "transition-colors",
              isError && "bg-red-200 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded px-0.5"
            )}
          >
            {token}
          </span>
        );
      })}
    </div>
  );
}

interface PhonemeErrorListProps {
  errors: PhonemeError[];
  className?: string;
}

export function PhonemeErrorList({ errors, className }: PhonemeErrorListProps) {
  if (errors.length === 0) return null;

  return (
    <div className={cn("space-y-2", className)}>
      <span className="text-sm font-medium text-foreground">音素错误</span>
      <div className="space-y-1">
        {errors.map((e, i) => (
          <div
            key={i}
            className="flex items-center gap-2 text-sm bg-muted/50 rounded-lg px-3 py-2"
          >
            <span className="font-mono text-red-500">/{e.phonemeExpected}/</span>
            <span className="text-muted-foreground">→</span>
            <span className="font-mono text-yellow-500">/{e.phonemeActual}/</span>
            <span className="text-muted-foreground ml-2">位于 &ldquo;{e.word}&rdquo;</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {Math.round(e.confidence * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
