"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface Shortcut {
  keys: string[];
  label: string;
}

const keyClass =
  "inline-flex items-center justify-center min-w-[22px] h-[22px] rounded border border-[var(--hairline-strong)] bg-[var(--surface-2)] px-1 font-mono text-[11px] text-[var(--ink-soft)]";

/** Compact keyboard-shortcut reference. */
export function KeyboardHints({
  shortcuts,
  className,
  title = "Shortcuts",
}: {
  shortcuts: Shortcut[];
  className?: string;
  title?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-faint)]">
        {title}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {shortcuts.map((s, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="flex items-center gap-1">
              {s.keys.map((k, j) => (
                <span key={j} className={keyClass}>
                  {k}
                </span>
              ))}
            </span>
            <span className="text-[12px] text-[var(--ink-soft)]">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
