"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import type { RecognitionMode } from "@/services/types";
import { prepareLetterFeedbackAudio } from "@/lib/letterFeedback";

/** Primary start/stop recognition control with camera coupling. */
export function RecognitionControl({
  mode,
  className,
}: {
  mode?: RecognitionMode;
  className?: string;
}) {
  const { status, startRecognition, stopRecognition, startCamera, busyAction } =
    useSignVoiceStore();
  const recognizing = status?.recognizing ?? false;
  const camera = status?.camera ?? "unknown";
  const cameraReady = camera === "running";

  const [pending, setPending] = React.useState(false);

  const handleStart = async () => {
    setPending(true);
    try {
      await prepareLetterFeedbackAudio();
      if (!cameraReady) await startCamera();
      await startRecognition(mode);
    } catch {
      // The store retains the service error for the workspace diagnostic panel.
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {recognizing ? (
        <Button
          onClick={() => stopRecognition()}
          disabled={busyAction === "recognition"}
          className="gap-2 bg-[var(--coral)] text-white hover:bg-[var(--coral)]/90"
        >
          <span className="grid h-4 w-4 place-items-center rounded-[3px] bg-white/90" aria-hidden>
            <span className="h-2 w-2 rounded-[1px] bg-[var(--coral)]" />
          </span>
          Stop recognition
        </Button>
      ) : (
        <Button
          onClick={handleStart}
          disabled={pending || busyAction === "recognition"}
          className="gap-2 bg-[var(--teal)] text-[var(--background)] hover:bg-[var(--teal-soft)]"
        >
          <span className="h-3 w-3 rounded-full bg-[var(--background)] animate-sv-pulse" aria-hidden />
          {pending
            ? "Starting…"
            : cameraReady
              ? "Start recognition"
              : "Start camera & recognition"}
        </Button>
      )}
    </div>
  );
}
