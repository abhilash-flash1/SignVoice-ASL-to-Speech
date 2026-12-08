"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  CameraOffIcon,
  WifiOffIcon,
  AlertTriangleIcon,
  GaugeIcon,
  SpeakIcon,
  CpuIcon,
  HandIcon,
} from "./Icons";

type ErrorKind =
  | "camera-unavailable"
  | "camera-denied"
  | "model-loading"
  | "backend-disconnected"
  | "prediction-unavailable"
  | "low-confidence"
  | "speech-error"
  | "no-hand";

const META: Record<
  ErrorKind,
  { title: string; tone: "amber" | "coral"; icon: React.ReactNode; recovery: string }
> = {
  "camera-unavailable": {
    title: "Camera unavailable",
    tone: "coral",
    icon: <CameraOffIcon size={16} />,
    recovery:
      "Close other apps using the webcam, reconnect the device, then start recognition again.",
  },
  "camera-denied": {
    title: "Camera permission denied",
    tone: "coral",
    icon: <CameraOffIcon size={16} />,
    recovery:
      "Allow camera access for SignVoice in your system privacy settings, then restart the camera.",
  },
  "model-loading": {
    title: "Models are still loading",
    tone: "amber",
    icon: <CpuIcon size={16} />,
    recovery:
      "The Random Forest and LSTM models are warming up. This only takes a moment — try again shortly.",
  },
  "backend-disconnected": {
    title: "Backend disconnected",
    tone: "coral",
    icon: <WifiOffIcon size={16} />,
    recovery:
      "The local Python service is not reachable. Start the service, then SignVoice will reconnect automatically.",
  },
  "prediction-unavailable": {
    title: "Prediction unavailable",
    tone: "amber",
    icon: <GaugeIcon size={16} />,
    recovery:
      "Recognition returned no prediction. Reposition your hand and ensure good lighting, then continue.",
  },
  "low-confidence": {
    title: "Low confidence",
    tone: "amber",
    icon: <AlertTriangleIcon size={16} />,
    recovery:
      "The model is not sure yet. Slow down your gesture, face your palm to the camera, and improve lighting.",
  },
  "speech-error": {
    title: "Speech error",
    tone: "coral",
    icon: <SpeakIcon size={16} />,
    recovery:
      "Offline TTS could not play. Check system volume and that a voice pack is installed.",
  },
  "no-hand": {
    title: "No hand detected",
    tone: "amber",
    icon: <HandIcon size={16} />,
    recovery:
      "Center your hand in the frame, spread your fingers slightly, and keep the palm facing the camera.",
  },
};

/** A single inline error/status banner with a recovery hint. */
export function ErrorBanner({
  kind,
  onRetry,
  onDismiss,
  className,
}: {
  kind: ErrorKind;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}) {
  const meta = META[kind];
  const color =
    meta.tone === "coral"
      ? "border-[var(--coral)]/40 bg-[var(--coral)]/[0.07] text-[var(--coral)]"
      : "border-[var(--amber)]/40 bg-[var(--amber)]/[0.07] text-[var(--amber)]";
  const iconBg =
    meta.tone === "coral"
      ? "bg-[var(--coral)]/15 text-[var(--coral)]"
      : "bg-[var(--amber)]/15 text-[var(--amber)]";
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3.5",
        color,
        className
      )}
    >
      <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-md", iconBg)}>
        {meta.icon}
      </span>
      <div className="flex-1">
        <div className="text-[13px] font-semibold text-[var(--ink)]">{meta.title}</div>
        <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--ink-soft)]">
          {meta.recovery}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {onRetry ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={onRetry}
            className="h-7 px-2 text-[12px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            Retry
          </Button>
        ) : null}
        {onDismiss ? (
          <button
            onClick={onDismiss}
            aria-label="Dismiss"
            className="grid h-7 w-7 place-items-center rounded-md text-[var(--ink-faint)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            ✕
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Showcase of all error states — used on the Help / status reference. */
export function ErrorStateGallery() {
  const kinds = Object.keys(META) as ErrorKind[];
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {kinds.map((k) => (
        <ErrorBanner key={k} kind={k} />
      ))}
    </div>
  );
}
