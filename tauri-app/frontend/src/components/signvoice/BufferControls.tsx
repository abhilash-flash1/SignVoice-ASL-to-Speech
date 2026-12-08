"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import type { RecognitionMode } from "@/services/types";
import { letterSpeechText } from "@/lib/speechText";
import { SpeakingWaveform } from "./Icons";

/** The buffer/speech control bar used in workspace + letter + word screens. */
export function BufferControls({
  className,
  compact = false,
  mode,
}: {
  className?: string;
  compact?: boolean;
  mode: RecognitionMode;
}) {
  const { status, deleteLast, insertSpace, clearBuffer, speak, isSpeaking, busyAction } =
    useSignVoiceStore();
  const tokens = (status?.buffer?.tokens ?? []).filter((token) =>
    mode === "letter"
      ? token.kind === "letter" || token.kind === "space"
      : token.kind === "word" || token.kind === "space"
  );
  const text = tokens.map((token) => token.kind === "space" ? " " : token.value).join("");
  const speechText = mode === "letter"
    ? letterSpeechText(tokens)
    : [...tokens].reverse().find((token) => token.kind === "word")?.value ?? "";
  const hasText = text.trim().length > 0;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] p-1.5",
        className
      )}
    >
      <Button
        variant="ghost"
        size="sm"
        onClick={() => deleteLast()}
        disabled={!hasText || busyAction === "speak"}
        className="gap-1.5 text-[12px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
      >
        <Kbd>⌫</Kbd> Delete
      </Button>
      {mode === "letter" ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertSpace()}
          disabled={busyAction === "speak"}
          className="gap-1.5 text-[12px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          <Kbd>Space</Kbd> Space
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => clearBuffer()}
        disabled={!hasText || busyAction === "speak"}
        className="gap-1.5 text-[12px] text-[var(--ink-soft)] hover:text-[var(--coral)]"
      >
        Clear
      </Button>
      <div className="ml-auto">
        <Button
          size="sm"
          onClick={async () => {
            await speak(speechText);
            if (mode === "letter") await clearBuffer();
          }}
          disabled={!speechText || isSpeaking}
          className="gap-2 bg-[var(--teal)] text-[var(--background)] hover:bg-[var(--teal-soft)]"
        >
          {isSpeaking ? (
            <>
              <SpeakingWaveform active /> Speaking…
            </>
          ) : (
            <>
              <SpeakingWaveform active={false} /> {mode === "letter" ? "Speak composed text" : "Speak latest word"}
            </>
          )}
        </Button>
      </div>
      {!compact ? (
        <span className="hidden text-[11px] text-[var(--ink-faint)] lg:inline">
          {text.length} chars
        </span>
      ) : null}
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-[var(--hairline-strong)] bg-[var(--surface-2)] px-1 font-mono text-[10px] text-[var(--ink-soft)]">
      {children}
    </span>
  );
}
