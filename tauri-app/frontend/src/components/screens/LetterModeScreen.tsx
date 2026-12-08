"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { CameraStage } from "@/components/signvoice/CameraStage";
import { ConfidenceMeter } from "@/components/signvoice/ConfidenceMeter";
import { PredictionDisplay } from "@/components/signvoice/PredictionDisplay";
import { TextBufferView } from "@/components/signvoice/TextBufferView";
import { BufferControls } from "@/components/signvoice/BufferControls";
import { RecognitionControl } from "@/components/signvoice/RecognitionControl";
import { SessionTimer } from "@/components/signvoice/SessionTimer";
import { KeyboardHints, type Shortcut } from "@/components/signvoice/KeyboardHints";
import { Panel, PanelHeader, PanelBody } from "@/components/signvoice/Panel";
import { StatusPill } from "@/components/signvoice/StatusPill";
import {
  PulseIcon,
  HandIcon,
  LetterCubeIcon,
  ClockIcon,
} from "@/components/signvoice/Icons";

const SHORTCUTS: Shortcut[] = [
  { keys: ["1"], label: "Letter mode" },
  { keys: ["2"], label: "Word mode" },
  { keys: ["Space"], label: "Insert space" },
  { keys: ["⌫"], label: "Delete last" },
  { keys: ["S"], label: "Speak composed text" },
  { keys: ["Esc"], label: "Stop" },
];

export function LetterModeScreen() {
  const { status, settings, switchMode } = useSignVoiceStore();
  const recognizing = status?.recognizing ?? false;
  const prediction = status?.currentPrediction ?? null;
  const rawBuffer = status?.buffer ?? null;
  const buffer = rawBuffer
    ? {
        ...rawBuffer,
        tokens: rawBuffer.tokens.filter((token) => token.kind === "letter" || token.kind === "space"),
        text: rawBuffer.tokens
          .filter((token) => token.kind === "letter" || token.kind === "space")
          .map((token) => token.kind === "space" ? " " : token.value)
          .join(""),
      }
    : null;
  const handDetected = status?.handDetected ?? false;
  const mode = status?.mode ?? "letter";

  // Recent letters = last 8 letter tokens
  const recentLetters = (buffer?.tokens ?? [])
    .filter((t) => t.kind === "letter")
    .slice(-8)
    .map((t) => t.value);

  React.useEffect(() => {
    if (mode !== "letter") {
      // ensure we're in letter mode when this screen is active
      switchMode("letter");
    }
  }, []);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
      {/* Left: camera + buffer */}
      <div className="flex flex-col gap-6">
        <Panel inset>
          <PanelHeader
            title="Letter mode · ASL A–Z"
            subtitle="Random Forest · stabilized letter predictions"
            icon={<LetterCubeIcon size={16} />}
            right={
              <div className="flex items-center gap-2">
                <SessionTimer seconds={status?.sessionSeconds ?? 0} running={recognizing} />
              </div>
            }
          />
          <PanelBody className="space-y-4">
            <CameraStage
              camera={status?.camera ?? "unknown"}
              recognizing={recognizing}
              phase={status?.phase ?? "idle"}
              handDetected={handDetected}
              streamUrl={status?.cameraStreamUrl}
              showLandmarks={settings.showLandmarksOverlay}
              mirror={settings.mirrorPreview}
              emptyHint="Start recognition to capture ASL letters."
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RecognitionControl mode="letter" />
              <div className="flex items-center gap-2">
                {recognizing ? (
                  <StatusPill tone={handDetected ? "teal" : "amber"} dot pulse={handDetected}>
                    {handDetected ? "Tracking hand" : "Searching"}
                  </StatusPill>
                ) : (
                  <StatusPill tone="muted">Idle</StatusPill>
                )}
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Sentence buffer"
            subtitle="Sign letters; both fists or Space separates words"
            icon={<PulseIcon size={16} />}
            right={
              <span className="text-[11px] text-[var(--ink-faint)]">
                {(buffer?.text?.length ?? 0)} chars
              </span>
            }
          />
          <PanelBody className="space-y-3">
            <TextBufferView buffer={buffer} speaking={status?.phase === "speaking"} groupLetters />
            <BufferControls mode="letter" />
          </PanelBody>
        </Panel>
      </div>

      {/* Right: prediction + recent + shortcuts */}
      <div className="flex flex-col gap-6">
        <PredictionDisplay
          prediction={prediction}
          mode="letter"
          phase={status?.phase}
          recognizing={recognizing}
          handDetected={handDetected}
          letterCommit={status?.letterCommit}
        />

        <Panel>
          <PanelHeader
            title="Stabilization progress"
            subtitle="Letters commit once stable"
            icon={<ClockIcon size={16} />}
          />
          <PanelBody className="space-y-4">
            <ConfidenceMeter
              value={prediction?.stability ?? 0}
              label="Letter stability"
              size="lg"
            />
            <StabilityTrackers value={prediction?.stability ?? 0} active={recognizing && handDetected} />
            <p className="text-[12px] leading-relaxed text-[var(--ink-faint)]">
              A letter is committed to the buffer only after several stable
              frames. This prevents flicker from being written as text.
            </p>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Recent letters"
            subtitle="Last recognized letters"
            icon={<HandIcon size={16} />}
          />
          <PanelBody>
            {recentLetters.length === 0 ? (
              <div className="flex h-16 items-center justify-center text-[13px] text-[var(--ink-faint)]">
                No letters yet — start recognition.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {recentLetters.map((l, i) => (
                  <span
                    key={i}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-lg border font-mono text-[15px] font-semibold",
                      i === recentLetters.length - 1
                        ? "border-[var(--teal)]/40 bg-[var(--teal)]/15 text-[var(--teal)]"
                        : "border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-soft)]"
                    )}
                  >
                    {l}
                  </span>
                ))}
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelBody>
            <KeyboardHints shortcuts={SHORTCUTS} />
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}

function StabilityTrackers({ value, active }: { value: number; active: boolean }) {
  const cells = 6;
  const filled = Math.round(value * cells);
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: cells }).map((_, i) => {
        const on = i < filled;
        return (
          <span
            key={i}
            className={cn(
              "h-2 flex-1 rounded-full transition-colors",
              on
                ? "bg-[var(--teal)]"
                : active
                  ? "bg-[var(--surface-3)]"
                  : "bg-[var(--hairline)]"
            )}
          />
        );
      })}
      <span className="ml-2 font-mono text-[11px] text-[var(--ink-faint)]">
        {Math.round(value * 100)}%
      </span>
    </div>
  );
}
