"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import type { RecognitionMode } from "@/services/types";
import { LetterCubeIcon, WordStackIcon } from "./Icons";

/** Segmented Letter/Word mode switch. Switching is a destructive op
 * (the two models must not run simultaneously), so we show a hint. */
export function ModeSwitch({
  mode,
  onChange,
  recognizing,
  className,
}: {
  mode: RecognitionMode;
  onChange: (m: RecognitionMode) => void;
  recognizing?: boolean;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Recognition mode"
      className={cn(
        "inline-flex items-center gap-1 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] p-1",
        className
      )}
    >
      <ModeButton
        active={mode === "letter"}
        onClick={() => onChange("letter")}
        disabled={recognizing && mode === "letter"}
        icon={<LetterCubeIcon size={15} />}
        label="Letter"
        sub="A–Z"
      />
      <ModeButton
        active={mode === "word"}
        onClick={() => onChange("word")}
        disabled={recognizing && mode === "word"}
        icon={<WordStackIcon size={15} />}
        label="Word"
        sub="5 words"
      />
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  disabled,
  icon,
  label,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  sub: string;
}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
        active
          ? "bg-[var(--teal)] text-[var(--background)] shadow-[0_1px_0_rgba(0,0,0,0.25)]"
          : "text-[var(--ink-soft)] hover:bg-[var(--surface-2)]",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      {icon}
      <span className="flex flex-col leading-none">
        <span>{label}</span>
        <span className={cn("text-[9px] font-medium uppercase tracking-[0.14em]", active ? "text-[var(--background)]/70" : "text-[var(--ink-faint)]")}>
          {sub}
        </span>
      </span>
    </button>
  );
}
