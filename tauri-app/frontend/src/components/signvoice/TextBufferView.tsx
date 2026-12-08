"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import type { TextBuffer } from "@/services/types";

/** Composed text buffer with tokenized display + caret. */
export function TextBufferView({
  buffer,
  speaking,
  groupLetters = false,
  className,
}: {
  buffer: TextBuffer | null;
  speaking?: boolean;
  groupLetters?: boolean;
  className?: string;
}) {
  const text = buffer?.text ?? "";
  const sourceTokens = buffer?.tokens ?? [];
  const tokens = groupLetters ? groupLetterRuns(sourceTokens) : sourceTokens;

  return (
    <div
      className={cn(
        "group relative min-h-[132px] w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] p-4",
        speaking && "ring-1 ring-[var(--teal)]/40",
        className
      )}
    >
      {tokens.length === 0 ? (
        <div className="flex h-[100px] items-center justify-center text-[13px] text-[var(--ink-faint)]">
          Recognized text will appear here as you sign.
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-x-1 gap-y-2">
          {tokens.map((t, i) => {
            if (t.kind === "space") {
              return (
                <span key={i} className="inline-block w-2" aria-hidden>
                  {" "}
                </span>
              );
            }
            const isWord = t.kind === "word";
            return (
              <span
                key={i}
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-mono leading-tight",
                  isWord
                    ? "bg-[var(--amber)]/10 text-[var(--amber)]"
                    : "bg-[var(--teal)]/10 text-[var(--teal)]"
                )}
              >
                {t.value}
              </span>
            );
          })}
          <span className="ml-0.5 inline-block h-5 w-[2px] animate-sv-pulse bg-[var(--teal)]" aria-hidden />
        </div>
      )}
      {/* Plain-text mirror for accessibility + copy */}
      <div className="sr-only" aria-live="polite">
        {text}
      </div>
    </div>
  );
}

function groupLetterRuns(tokens: TextBuffer["tokens"]): TextBuffer["tokens"] {
  const grouped: TextBuffer["tokens"] = [];
  for (const token of tokens) {
    const previous = grouped[grouped.length - 1];
    if (token.kind === "letter" && previous?.kind === "letter") {
      previous.value += token.value;
    } else {
      grouped.push({ ...token });
    }
  }
  return grouped;
}
