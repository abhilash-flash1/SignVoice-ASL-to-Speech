"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * SignVoice Logo — abstract hand gesture + voice waveform.
 * One continuous stroke forms a stylized open hand with a raised
 * index finger; three ascending bars below evoke a waveform.
 * Optimized as an application icon: legible at 16px, scalable.
 */

export function Logo({
  className,
  size = 28,
  withWordmark = false,
}: {
  className?: string;
  size?: number;
  withWordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      {withWordmark ? (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight text-ink">
            SignVoice
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
            Assistive Speech
          </span>
        </span>
      ) : null}
    </span>
  );
}

export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="SignVoice"
      className={className}
    >
      <defs>
        <linearGradient id="sv-mark-grad" x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--teal)" />
          <stop offset="1" stopColor="var(--teal-soft)" />
        </linearGradient>
      </defs>
      {/* Rounded tile background — works as an app icon */}
      <rect x="0.5" y="0.5" width="31" height="31" rx="8" fill="var(--surface-2)" stroke="var(--hairline-strong)" />
      {/* Hand: palm + raised fingers as one continuous gesture */}
      <path
        d="M11.5 21.5c-.9-1.1-1.3-2.4-1.3-3.9v-4.2a1.25 1.25 0 0 1 2.5 0v-3.1a1.25 1.25 0 0 1 2.5 0v3.1a1.25 1.25 0 0 1 2.5 0v-3.6a1.25 1.25 0 0 1 2.5 0v4.1a1.25 1.25 0 0 1 2.5 0v3.6c0 2.1-.9 3.7-2.3 4.7-1.1.8-2.4 1.2-3.9 1.2-1.7 0-3.2-.6-4.2-1.6Z"
        fill="url(#sv-mark-grad)"
        opacity="0.92"
      />
      {/* Waveform — three ascending bars */}
      <g fill="var(--amber)">
        <rect x="6.5" y="25.2" width="2.2" height="2.6" rx="1.1" opacity="0.55" />
        <rect x="10.7" y="24.4" width="2.2" height="4.2" rx="1.1" opacity="0.75" />
        <rect x="14.9" y="23.4" width="2.2" height="6.2" rx="1.1" />
        <rect x="19.1" y="24.6" width="2.2" height="3.8" rx="1.1" opacity="0.7" />
        <rect x="23.3" y="25.6" width="2.2" height="2.2" rx="1.1" opacity="0.5" />
      </g>
    </svg>
  );
}
