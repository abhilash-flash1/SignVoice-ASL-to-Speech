"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { WORD_MODE_VOCABULARY } from "@/services/types";
import { CameraStage } from "@/components/signvoice/CameraStage";
import { ConfidenceMeter } from "@/components/signvoice/ConfidenceMeter";
import { TextBufferView } from "@/components/signvoice/TextBufferView";
import { BufferControls } from "@/components/signvoice/BufferControls";
import { RecognitionControl } from "@/components/signvoice/RecognitionControl";
import { SessionTimer } from "@/components/signvoice/SessionTimer";
import { Panel, PanelHeader, PanelBody } from "@/components/signvoice/Panel";
import { StatusPill } from "@/components/signvoice/StatusPill";
import {
  WordStackIcon,
  PulseIcon,
  GaugeIcon,
  CpuIcon,
} from "@/components/signvoice/Icons";

const PHASES = [
  { id: "waiting", label: "Waiting", desc: "Show a clear gesture to begin." },
  { id: "collecting", label: "Collecting", desc: "Recording 60 frames × 126 features." },
  { id: "recognizing", label: "Recognizing", desc: "LSTM scoring the sequence." },
  { id: "speaking", label: "Speaking", desc: "Offline TTS reading the word." },
] as const;

export function WordModeScreen() {
  const { status, settings, switchMode } = useSignVoiceStore();
  const recognizing = status?.recognizing ?? false;
  const prediction = status?.currentPrediction ?? null;
  const rawBuffer = status?.buffer ?? null;
  const buffer = rawBuffer
    ? {
        ...rawBuffer,
        tokens: rawBuffer.tokens.filter((token) => token.kind === "word" || token.kind === "space"),
        text: rawBuffer.tokens
          .filter((token) => token.kind === "word" || token.kind === "space")
          .map((token) => token.kind === "space" ? " " : token.value)
          .join(""),
      }
    : null;
  const progress = status?.sequenceProgress ?? 0;
  const phase = status?.phase ?? "idle";
  const mode = status?.mode ?? "word";
  const handDetected = status?.handDetected ?? false;

  // Word history from buffer tokens
  const wordTokens = (buffer?.tokens ?? []).filter((t) => t.kind === "word").map((t) => t.value);

  React.useEffect(() => {
    if (mode !== "word") {
      switchMode("word");
    }
  }, []);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
      {/* Left: camera + buffer */}
      <div className="flex flex-col gap-6">
        <Panel inset>
          <PanelHeader
            title="Word mode · trained gestures"
            subtitle="LSTM · 60-frame sequence × 126 landmarks"
            icon={<WordStackIcon size={16} />}
            right={<SessionTimer seconds={status?.sessionSeconds ?? 0} running={recognizing} />}
          />
          <PanelBody className="space-y-4">
            <CameraStage
              camera={status?.camera ?? "unknown"}
              recognizing={recognizing}
              phase={phase}
              handDetected={handDetected}
              streamUrl={status?.cameraStreamUrl}
              showLandmarks={settings.showLandmarksOverlay}
              mirror={settings.mirrorPreview}
              emptyHint="Start recognition to capture a word gesture sequence."
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RecognitionControl mode="word" />
              <div className="flex items-center gap-2">
                {recognizing ? (
                  <StatusPill tone="amber" dot pulse>
                    {phase}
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
            title="Composed text"
            subtitle="Recognized words assemble into speech"
            icon={<PulseIcon size={16} />}
          />
          <PanelBody className="space-y-3">
            <TextBufferView buffer={buffer} speaking={phase === "speaking"} />
            <BufferControls mode="word" />
          </PanelBody>
        </Panel>
      </div>

      {/* Right: detected word + sequence + vocabulary + phases */}
      <div className="flex flex-col gap-6">
        {/* Prominent detected word */}
        <Panel className="overflow-hidden">
          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-[var(--amber)]/10 blur-3xl" aria-hidden />
          <PanelBody className="relative">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Detected word
              </span>
              <WordStackIcon size={16} className="text-[var(--amber)]" />
            </div>
            <div className="mt-4 flex min-h-[110px] items-center justify-center">
              {prediction?.label && prediction.label !== "—" ? (
                <span className="text-[64px] font-semibold tracking-tight text-[var(--amber)] lowercase">
                  {prediction.label}
                </span>
              ) : recognizing ? (
                <div className="flex flex-col items-center gap-2 text-[var(--ink-faint)]">
                  <div className="h-12 w-12 rounded-full border-2 border-dashed border-[var(--hairline-strong)] animate-sv-pulse" />
                  <span className="text-[13px]">
                    {progress > 0 ? "Analyzing sequence…" : "Show a word gesture"}
                  </span>
                </div>
              ) : (
                <span className="text-[15px] text-[var(--ink-faint)]">
                  Start recognition to detect a word
                </span>
              )}
            </div>
            <div className="mt-4">
              <ConfidenceMeter value={prediction?.confidence ?? 0} label="Confidence" />
            </div>
          </PanelBody>
        </Panel>

        {/* Sequence progress */}
        <Panel>
          <PanelHeader
            title="Sequence collection"
            subtitle="60-frame sliding window"
            icon={<CpuIcon size={16} />}
          />
          <PanelBody className="space-y-4">
            <FrameTrack progress={progress} active={recognizing} />
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <Metric label="Frames captured" value={`${Math.round(progress * 60)} / 60`} />
              <Metric label="Feature width" value="126" />
              <Metric label="Model" value="LSTM" />
              <Metric label="Classes" value={`${WORD_MODE_VOCABULARY.length}`} />
            </div>
          </PanelBody>
        </Panel>

        {/* Phase stepper */}
        <Panel>
          <PanelHeader
            title="Pipeline phase"
            subtitle="Where the system is right now"
            icon={<GaugeIcon size={16} />}
          />
          <PanelBody>
            <ol className="flex flex-col gap-2.5">
              {PHASES.map((p) => {
                const active = phase === p.id;
                const done =
                  PHASES.findIndex((x) => x.id === phase) > PHASES.findIndex((x) => x.id === p.id);
                return (
                  <li key={p.id} className="flex items-center gap-3">
                    <span
                      className={cn(
                        "grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                        active
                          ? "border-[var(--amber)] bg-[var(--amber)]/15 text-[var(--amber)]"
                          : done
                            ? "border-[var(--teal)]/40 bg-[var(--teal)]/10 text-[var(--teal)]"
                            : "border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-faint)]"
                      )}
                    >
                      {done ? "✓" : p.id.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="flex-1">
                      <div
                        className={cn(
                          "text-[12px] font-medium",
                          active ? "text-[var(--ink)]" : "text-[var(--ink-soft)]"
                        )}
                      >
                        {p.label}
                      </div>
                      <div className="text-[11px] text-[var(--ink-faint)]">{p.desc}</div>
                    </div>
                    {active ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--amber)] animate-sv-pulse" />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </PanelBody>
        </Panel>

        {/* Vocabulary + history */}
        <div className="grid gap-6 sm:grid-cols-2">
          <Panel>
            <PanelHeader title="Trained words" subtitle="LSTM vocabulary" />
            <PanelBody>
              <div className="flex flex-wrap gap-1.5">
                {WORD_MODE_VOCABULARY.map((w) => {
                  const matched = prediction?.label === w;
                  return (
                    <span
                      key={w}
                      className={cn(
                        "rounded-md border px-2 py-1 font-mono text-[12px] lowercase",
                        matched
                          ? "border-[var(--amber)]/40 bg-[var(--amber)]/15 text-[var(--amber)]"
                          : "border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-soft)]"
                      )}
                    >
                      {w}
                    </span>
                  );
                })}
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Word history" subtitle="This session" />
            <PanelBody>
              {wordTokens.length === 0 ? (
                <div className="flex h-16 items-center justify-center text-[13px] text-[var(--ink-faint)]">
                  No words yet.
                </div>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {wordTokens.map((w, i) => (
                    <li
                      key={i}
                      className="rounded-md border border-[var(--hairline-strong)] bg-[var(--surface-2)] px-2 py-1 font-mono text-[12px] lowercase text-[var(--ink-soft)]"
                    >
                      {w}
                    </li>
                  ))}
                </ul>
              )}
            </PanelBody>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function FrameTrack({ progress, active }: { progress: number; active: boolean }) {
  const frames = 20; // visual cells representing the 60-frame window
  const filled = Math.round(progress * frames);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-faint)]">
          Window fill
        </span>
        <span className="font-mono text-[12px] tabular-nums text-[var(--ink-soft)]">
          {Math.round(progress * 100)}%
        </span>
      </div>
      <div className="flex items-center gap-0.5">
        {Array.from({ length: frames }).map((_, i) => {
          const on = i < filled;
          return (
            <span
              key={i}
              className={cn(
                "h-3 flex-1 rounded-[3px] transition-colors",
                on
                  ? "bg-[var(--amber)]"
                  : active
                    ? "bg-[var(--surface-3)]"
                    : "bg-[var(--hairline)]"
              )}
            />
          );
        })}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--hairline)] bg-[var(--surface-2)] px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--ink-faint)]">
        {label}
      </div>
      <div className="mt-0.5 font-mono text-[13px] text-[var(--ink)]">{value}</div>
    </div>
  );
}
