"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Horizontal confidence bar 0..1 with label and tone by level. */
export function ConfidenceMeter({
  value = 0,
  label = "Confidence",
  showValue = true,
  className,
  size = "md",
}: {
  value?: number; // 0..1
  label?: string;
  showValue?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const pct = Math.max(0, Math.min(1, value));
  const level = pct >= 0.8 ? "high" : pct >= 0.55 ? "mid" : "low";
  const barColor =
    level === "high"
      ? "var(--teal)"
      : level === "mid"
        ? "var(--amber)"
        : "var(--coral)";
  const heightCls = size === "sm" ? "h-1.5" : size === "lg" ? "h-3" : "h-2";
  return (
    <div className={cn("w-full", className)}>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-faint)]">
          {label}
        </span>
        {showValue ? (
          <span className="font-mono text-[12px] tabular-nums text-[var(--ink-soft)]">
            {Math.round(pct * 100)}%
          </span>
        ) : null}
      </div>
      <div
        className={cn("relative w-full overflow-hidden rounded-full bg-[var(--surface-3)]", heightCls)}
        role="progressbar"
        aria-valuenow={Math.round(pct * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="absolute left-0 top-0 h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${pct * 100}%`, background: barColor }}
        />
        <div
          className="absolute inset-0 rounded-full opacity-40 mix-blend-overlay"
          style={{
            background: `linear-gradient(90deg, transparent, ${barColor}55, transparent)`,
          }}
        />
      </div>
    </div>
  );
}
