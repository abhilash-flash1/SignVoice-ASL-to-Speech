"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * SignVoice — lightweight inline icon set tuned to the brand palette.
 * These avoid pulling heavier icon libs for status/decorative bits
 * that need brand-tinted colors. Lucide is still used for chrome.
 */

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 18, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...props,
  };
}

export const HandIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0 0V4.5a1.5 1.5 0 0 1 3 0V10m0 0V6.5a1.5 1.5 0 0 1 3 0V13m0 0V9.5a1.5 1.5 0 0 1 3 0v5.5c0 3.6-2.4 6-6 6-3 0-4.7-1.2-6.2-3.2l-2.4-3.2a1.6 1.6 0 0 1 2.5-2L8 14" />
  </svg>
);

export const WaveIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M3 12h2l2-6 3 14 3-18 3 12 2-4h3" />
  </svg>
);

export const SpeakIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M4 9v6h4l5 4V5L8 9H4Z" />
    <path d="M16 9c1 1 1 5 0 6" />
    <path d="M18.5 7c2 2.4 2 7.6 0 10" />
  </svg>
);

export const CameraOffIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M3 3l18 18" />
    <path d="M21 16V8l-4 3-2-1.5-2.4 2.4" />
    <path d="M5 8h6l2-1.5V8m-8 0a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h8" />
  </svg>
);

export const LetterCubeIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M9.5 9.5h5M12 9.5v5" />
  </svg>
);

export const WordStackIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <rect x="4" y="5" width="16" height="4" rx="1.2" />
    <rect x="4" y="11" width="16" height="4" rx="1.2" />
    <path d="M7 19h10" />
  </svg>
);

export const ShieldCheckIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M12 3l7 3v5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3Z" />
    <path d="M9 12l2 2 4-4.5" />
  </svg>
);

export const PulseIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M2 12h4l2-7 4 18 3-12 2 5h5" />
  </svg>
);

export const GaugeIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M5 18a9 9 0 1 1 14 0" />
    <path d="M12 13l3.5-2.5" />
    <circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);

export const ClockIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const CpuIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <rect x="9" y="9" width="6" height="6" rx="1" />
    <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
  </svg>
);

export const WifiOffIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M3 3l18 18" />
    <path d="M5 12.5a13 13 0 0 1 4-2.8" />
    <path d="M19 12.5a13 13 0 0 0-4.6-3" />
    <path d="M9 16a8 8 0 0 1 6 0" />
    <path d="M12 19.5v.01" />
  </svg>
);

export const AlertTriangleIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M12 4l9 16H3l9-16Z" />
    <path d="M12 10v4" />
    <path d="M12 17.5v.01" />
  </svg>
);

export const SparkIcon = (p: IconProps) => (
  <svg {...base(p)} aria-hidden>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" />
  </svg>
);

/** Waveform animation used for "speaking" feedback. */
export function SpeakingWaveform({ className, active = true }: { className?: string; active?: boolean }) {
  const bars = [0.4, 0.8, 1, 0.6, 0.9, 0.5, 0.75];
  return (
    <span className={cn("inline-flex items-end gap-0.5", className)} aria-hidden>
      {bars.map((b, i) => (
        <span
          key={i}
          className={cn(
            "w-[3px] rounded-full",
            active ? "animate-sv-wave bg-[var(--teal)]" : "bg-[var(--hairline-strong)]"
          )}
          style={{
            height: `${b * 16 + 6}px`,
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </span>
  );
}
