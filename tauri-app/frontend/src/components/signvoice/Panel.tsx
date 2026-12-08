"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Premium panel: hairline border, subtle gradient, optional header. */
export const Panel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { inset?: boolean }
>(function Panel({ className, inset, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn(
        "relative rounded-2xl border border-[var(--hairline-strong)] bg-[var(--surface)]",
        inset && "ring-1 ring-inset ring-[var(--hairline)]",
        className
      )}
      {...props}
    />
  );
});

export function PanelHeader({
  title,
  subtitle,
  icon,
  right,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 border-b border-[var(--hairline)] px-5 py-4",
        className
      )}
    >
      <div className="flex items-start gap-3">
        {icon ? (
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--teal)]">
            {icon}
          </div>
        ) : null}
        <div>
          <div className="text-[13px] font-semibold tracking-tight text-[var(--ink)]">
            {title}
          </div>
          {subtitle ? (
            <div className="mt-0.5 text-[12px] text-[var(--ink-faint)]">
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

export function PanelBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}
