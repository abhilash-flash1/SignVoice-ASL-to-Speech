"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { CameraOffIcon } from "./Icons";
import type { CameraStatus, RecognitionPhase } from "@/services/types";

/**
 * The camera preview stage. Real webcam frames arrive from the local
 * Python service; the idle backdrop is shown until the camera is started.
 */
export function CameraStage({
  camera,
  recognizing,
  phase,
  handDetected,
  streamUrl,
  showLandmarks = true,
  mirror = true,
  emptyHint,
  children,
  className,
}: {
  camera: CameraStatus;
  recognizing: boolean;
  phase: RecognitionPhase;
  handDetected?: boolean;
  streamUrl?: string;
  showLandmarks?: boolean;
  mirror?: boolean;
  emptyHint?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const live = camera === "running";
  return (
    <div
      className={cn(
        "relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--hairline-strong)] bg-black",
        className
      )}
    >
      {/* Real camera stream from the local Python service. */}
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-500",
          live ? "opacity-100" : "opacity-0",
          mirror && "[transform:scaleX(-1)]"
        )}
      >
        {live && streamUrl ? (
          <img
            src={streamUrl}
            alt="Live webcam preview"
            className={cn("absolute inset-0 h-full w-full object-cover", mirror && "scale-x-[-1]")}
          />
        ) : null}
        {/* Subtle backdrop; landmarks below are only shown for a live feed. */}
        <div className={cn("absolute inset-0", !streamUrl && "bg-[radial-gradient(120%_120%_at_50%_0%,#13202b_0%,#0a0f17_60%,#070a10_100%)]")} />
        {!streamUrl ? <div className="absolute inset-0 bg-dotgrid opacity-50" /> : null}
        {/* Vignette */}
        <div className="absolute inset-0 shadow-[inset_0_0_120px_rgba(0,0,0,0.6)]" />
        {/* Center hand landmark hint */}
        {showLandmarks && handDetected && !streamUrl ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative h-[58%] w-[46%]">
              {/* tracking ring */}
              <div className="absolute inset-0 rounded-[40%] border border-[var(--teal)]/40" />
              {/* fingertip nodes */}
              <LandmarkDots />
            </div>
          </div>
        ) : null}
        {/* Scanning sweep when recognizing */}
        {recognizing ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-b from-[var(--teal)]/70 to-transparent animate-sv-sweep" />
        ) : null}
      </div>

      {/* Corner registration marks */}
      <CornerMarks live={live} />

      {/* Overlays */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] backdrop-blur",
              live
                ? "border-[var(--teal)]/40 bg-black/40 text-[var(--teal)]"
                : "border-white/15 bg-black/40 text-white/60"
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                live ? "bg-[var(--teal)] animate-sv-pulse" : "bg-white/40"
              )}
            />
            {live ? "LIVE" : "OFFLINE"}
          </span>
          {recognizing ? (
            <span className="rounded-full border border-[var(--amber)]/40 bg-black/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--amber)] backdrop-blur">
              {phase}
            </span>
          ) : null}
        </div>
      </div>

      {/* Empty state when camera stopped */}
      {!live ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(120%_120%_at_50%_0%,#13202b_0%,#0a0f17_70%)] text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-faint)]">
            <CameraOffIcon size={20} />
          </div>
          <div className="px-6 text-[13px] text-[var(--ink-soft)]">
            {emptyHint ?? "Camera is off. Start the camera to begin recognizing."}
          </div>
        </div>
      ) : null}

      {children}
    </div>
  );
}

function CornerMarks({ live }: { live: boolean }) {
  const c = live ? "border-[var(--teal)]/50" : "border-white/15";
  return (
    <div className="pointer-events-none absolute inset-3">
      <span className={cn("absolute left-0 top-0 h-3 w-3 rounded-tl border-l-2 border-t-2", c)} />
      <span className={cn("absolute right-0 top-0 h-3 w-3 rounded-tr border-r-2 border-t-2", c)} />
      <span className={cn("absolute bottom-0 left-0 h-3 w-3 rounded-bl border-b-2 border-l-2", c)} />
      <span className={cn("absolute bottom-0 right-0 h-3 w-3 rounded-br border-b-2 border-r-2", c)} />
    </div>
  );
}

function LandmarkDots() {
  // Decorative fingertip landmark dots (preview only).
  const points = [
    { x: 18, y: 8 }, { x: 38, y: 4 }, { x: 58, y: 8 }, { x: 78, y: 18 }, { x: 88, y: 40 },
    { x: 50, y: 50 }, { x: 30, y: 60 }, { x: 20, y: 70 }, { x: 60, y: 80 },
  ];
  return (
    <>
      {points.map((p, i) => (
        <span
          key={i}
          className="absolute h-1.5 w-1.5 rounded-full bg-[var(--teal)] shadow-[0_0_8px_var(--teal)]"
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
        />
      ))}
      {/* connecting lines */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <path
          d="M18 8 38 4 58 8 78 18 88 40 50 50 30 60 20 70 60 80"
          stroke="var(--teal)"
          strokeOpacity={0.35}
          strokeWidth={0.6}
          fill="none"
        />
      </svg>
    </>
  );
}
