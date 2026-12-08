"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ClockIcon } from "./Icons";

/** Formats seconds → mm:ss. */
function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SessionTimer({
  seconds = 0,
  running = false,
  className,
}: {
  seconds?: number;
  running?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 py-1.5",
        className
      )}
      aria-label={`Session time ${fmt(seconds)}`}
    >
      <ClockIcon
        size={14}
        className={running ? "text-[var(--teal)]" : "text-[var(--ink-faint)]"}
      />
      <span className="font-mono text-[13px] tabular-nums text-[var(--ink)]">
        {fmt(seconds)}
      </span>
      <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
        session
      </span>
    </div>
  );
}
