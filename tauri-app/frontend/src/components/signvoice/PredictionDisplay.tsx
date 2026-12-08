"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ConfidenceMeter } from "./ConfidenceMeter";
import { SpeakingWaveform } from "./Icons";
import type { LetterCommit, Prediction, RecognitionMode } from "@/services/types";

/** Big current-prediction display. Adapts to letter vs word mode. */
export function PredictionDisplay({
  prediction,
  mode,
  phase,
  recognizing,
  handDetected = false,
  letterCommit,
  className,
}: {
  prediction: Prediction | null;
  mode: RecognitionMode;
  phase?: string;
  recognizing?: boolean;
  handDetected?: boolean;
  letterCommit?: LetterCommit | null;
  className?: string;
}) {
  const isWord = mode === "word";
  const hasLabel = !!prediction && prediction.label && prediction.label !== "—";
  const confidence = prediction?.confidence ?? 0;
  const committedRecently = !!letterCommit && Date.now() - letterCommit.at < 2500;

  return (
    <div
      className={cn(
        "relative flex flex-col gap-4 rounded-2xl border border-[var(--hairline-strong)] bg-[var(--surface)] p-6",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-faint)]">
          {isWord ? "Detected word" : "Detected letter"}
        </span>
        {recognizing ? (
          <span className="flex items-center gap-1.5 text-[11px] text-[var(--amber)]">
            <SpeakingWaveform active={false} />
            {phase ?? "working"}
          </span>
        ) : (
          <span className="text-[11px] text-[var(--ink-faint)]">Idle</span>
        )}
      </div>

      <div className="flex items-end justify-center py-4">
        {hasLabel ? (
          <div
            className={cn(
              "font-semibold leading-none tracking-tight",
              isWord
                ? "text-[56px] text-[var(--amber)]"
                : "text-[120px] text-[var(--teal)]"
            )}
          >
            {prediction!.label}
          </div>
        ) : recognizing ? (
          <div className="flex flex-col items-center gap-2 text-[var(--ink-faint)]">
            <div className="h-16 w-16 rounded-full border-2 border-dashed border-[var(--hairline-strong)] animate-sv-pulse" />
            <span className="text-[13px]">
              {isWord ? "Collecting gesture sequence…" : "Show a hand to the camera"}
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-[var(--ink-faint)]">
            <div className="h-16 w-16 rounded-full border-2 border-[var(--hairline)]" />
            <span className="text-[13px]">Recognition stopped</span>
          </div>
        )}
      </div>

      <ConfidenceMeter value={confidence} label="Confidence" />
      {!isWord && recognizing ? (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
            committedRecently
              ? "border-[var(--teal)]/50 bg-[var(--teal)]/12"
              : "border-[var(--hairline-strong)] bg-[var(--surface-2)]"
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={cn(
              "grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[13px] font-bold",
              committedRecently ? "border-[var(--teal)]/50 bg-[var(--teal)]/15 text-[var(--teal)]" : "border-[var(--hairline-strong)] text-[var(--ink-faint)]"
            )}>
              {committedRecently ? "✓" : handDetected ? "…" : "·"}
            </span>
            <span className="truncate text-[12px] font-medium text-[var(--ink-soft)]">
              {committedRecently
                ? "Letter added to text"
                : handDetected
                  ? "Hold steady to add letter"
                  : "Show your hand to the camera"}
            </span>
          </div>
          {committedRecently && letterCommit ? (
            <span className="font-mono text-lg font-bold text-[var(--teal)]">{letterCommit.label}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
