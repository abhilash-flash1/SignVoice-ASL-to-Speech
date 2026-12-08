"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Friendly empty state used across lists (history, etc.). */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[var(--surface)] p-10 text-center",
        className
      )}
    >
      {icon ? (
        <div className="grid h-12 w-12 place-items-center rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-faint)]">
          {icon}
        </div>
      ) : null}
      <div className="text-[15px] font-medium text-[var(--ink)]">{title}</div>
      {description ? (
        <div className="max-w-sm text-[13px] leading-relaxed text-[var(--ink-faint)]">
          {description}
        </div>
      ) : null}
      {action}
    </div>
  );
}
