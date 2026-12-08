"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "teal" | "amber" | "coral" | "muted" | "outline";

const toneMap: Record<Tone, string> = {
  teal: "bg-[var(--teal-dim)] text-[var(--teal)] border-[var(--teal)]/30",
  amber: "bg-[var(--amber)]/10 text-[var(--amber)] border-[var(--amber)]/30",
  coral: "bg-[var(--coral)]/10 text-[var(--coral)] border-[var(--coral)]/30",
  muted: "bg-[var(--surface-3)] text-[var(--ink-soft)] border-[var(--hairline-strong)]",
  outline: "bg-transparent text-[var(--ink-soft)] border-[var(--hairline-strong)]",
};

/** Small status pill with optional leading dot. */
export function StatusPill({
  children,
  tone = "muted",
  dot = false,
  pulse = false,
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-wide",
        toneMap[tone],
        className
      )}
    >
      {dot ? (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full bg-current",
            pulse && "animate-sv-pulse"
          )}
        />
      ) : null}
      {children}
    </span>
  );
}
