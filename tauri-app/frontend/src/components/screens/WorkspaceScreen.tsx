"use client";

import * as React from "react";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { CameraStage } from "@/components/signvoice/CameraStage";
import { ConfidenceMeter } from "@/components/signvoice/ConfidenceMeter";
import { ModeSwitch } from "@/components/signvoice/ModeSwitch";
import { SessionTimer } from "@/components/signvoice/SessionTimer";
import { PredictionDisplay } from "@/components/signvoice/PredictionDisplay";
import { TextBufferView } from "@/components/signvoice/TextBufferView";
import { BufferControls } from "@/components/signvoice/BufferControls";
import { RecognitionControl } from "@/components/signvoice/RecognitionControl";
import { Panel, PanelHeader, PanelBody } from "@/components/signvoice/Panel";
import { StatusPill } from "@/components/signvoice/StatusPill";
import {
  PulseIcon,
  GaugeIcon,
  HandIcon,
  SparkIcon,
  AlertTriangleIcon,
} from "@/components/signvoice/Icons";

export function WorkspaceScreen() {
  const { status, statusError, switchMode, settings } = useSignVoiceStore();
  const mode = status?.mode ?? settings.defaultMode;
  const recognizing = status?.recognizing ?? false;
  const prediction = status?.currentPrediction ?? null;
  const handDetected = status?.handDetected ?? false;

  return (
    <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
      {/* Left: camera + buffer */}
      <div className="flex flex-col gap-6 xl:sticky xl:top-4 xl:self-start">
        <Panel inset>
          <PanelHeader
            title="Live camera preview"
            subtitle="MediaPipe hand landmarks · single webcam"
            icon={<PulseIcon size={16} />}
            right={
              <div className="flex items-center gap-2">
                <ModeSwitch
                  mode={mode}
                  onChange={(m) => switchMode(m)}
                  recognizing={recognizing}
                />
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
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RecognitionControl mode={mode} />
              <div className="flex items-center gap-2">
                {recognizing ? (
                  <StatusPill tone={handDetected ? "teal" : "amber"} dot pulse={handDetected}>
                    {handDetected ? "Hand tracked" : "Searching for hand"}
                  </StatusPill>
                ) : (
                  <StatusPill tone="muted">Recognition idle</StatusPill>
                )}
                <SessionTimer seconds={status?.sessionSeconds ?? 0} running={recognizing} />
              </div>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader
            title="Text buffer"
            subtitle="Assembled from recognized letters and words"
            icon={<SparkIcon size={16} />}
          />
          <PanelBody className="space-y-3">
            <TextBufferView
              buffer={status?.buffer ?? null}
              speaking={status?.phase === "speaking"}
              groupLetters={mode === "letter"}
            />
            <BufferControls mode={mode} />
          </PanelBody>
        </Panel>
      </div>

      {/* Right: prediction + diagnostics */}
      <div className="flex flex-col gap-6">
        {statusError || status?.error ? (
          <Panel className="border-[var(--coral)]/40 bg-[var(--coral)]/[0.06]">
            <PanelBody className="flex items-start gap-3">
              <AlertTriangleIcon size={18} className="mt-0.5 text-[var(--coral)]" />
              <div role="alert">
                <div className="text-[13px] font-medium text-[var(--ink)]">SignVoice service issue</div>
                <p className="mt-1 break-words text-[12px] leading-relaxed text-[var(--ink-soft)]">
                  {statusError ?? status?.error}
                </p>
              </div>
            </PanelBody>
          </Panel>
        ) : null}
        <PredictionDisplay
          prediction={prediction}
          mode={mode}
          phase={status?.phase}
          recognizing={recognizing}
          handDetected={handDetected}
          letterCommit={status?.letterCommit}
        />

        <Panel>
          <PanelHeader
            title="Recognition diagnostics"
            subtitle="Live signal quality"
            icon={<GaugeIcon size={16} />}
          />
          <PanelBody className="space-y-4">
            <Row label="Stability" hint="How settled the current prediction is">
              <ConfidenceMeter
                value={prediction?.stability ?? 0}
                label="Stability"
                showValue
              />
            </Row>
            <Row label="Hand presence">
              <StatusPill tone={handDetected ? "teal" : "amber"} dot>
                {handDetected ? "Detected" : "Not detected"}
              </StatusPill>
            </Row>
            <Row label="Mode">
              <StatusPill tone={mode === "letter" ? "teal" : "amber"}>
                {mode === "letter" ? "Letter (Random Forest)" : "Word (LSTM 60-frame)"}
              </StatusPill>
            </Row>
            <Row label="Phase">
              <span className="font-mono text-[12px] capitalize text-[var(--ink-soft)]">
                {status?.phase ?? "idle"}
              </span>
            </Row>
            {prediction?.alternatives && prediction.alternatives.length > 0 ? (
              <Row label="Alternatives">
                <div className="flex flex-wrap gap-1.5">
                  {prediction.alternatives.map((a, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-[var(--hairline-strong)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-faint)]"
                    >
                      {a.label} · {Math.round(a.confidence * 100)}%
                    </span>
                  ))}
                </div>
              </Row>
            ) : null}
          </PanelBody>
        </Panel>

        {!recognizing ? (
          <Panel className="border-[var(--amber)]/30 bg-[var(--amber)]/[0.06]">
            <PanelBody className="flex items-start gap-3">
              <HandIcon size={18} className="mt-0.5 text-[var(--amber)]" />
              <div>
                <div className="text-[13px] font-medium text-[var(--ink)]">
                  Ready when you are
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-soft)]">
                  Press <span className="font-mono text-[var(--ink)]">Start recognition</span> to
                  begin. Hold one hand up to the camera at roughly arm’s length
                  with good, even lighting.
                </p>
              </div>
            </PanelBody>
          </Panel>
        ) : null}

        {!handDetected && recognizing ? (
          <Panel className="border-[var(--amber)]/40">
            <PanelBody className="flex items-start gap-3">
              <AlertTriangleIcon size={18} className="mt-0.5 text-[var(--amber)]" />
              <div>
                <div className="text-[13px] font-medium text-[var(--ink)]">
                  No hand detected
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-soft)]">
                  Center your hand in the frame. Avoid bright backlight and
                  keep fingers spread.
                </p>
              </div>
            </PanelBody>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="text-[12px] font-medium text-[var(--ink-soft)]">{label}</div>
        {hint ? (
          <div className="text-[11px] text-[var(--ink-faint)]">{hint}</div>
        ) : null}
      </div>
      <div className="flex max-w-[60%] flex-1 justify-end">{children}</div>
    </div>
  );
}
