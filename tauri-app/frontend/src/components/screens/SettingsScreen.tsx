"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { Panel, PanelHeader, PanelBody } from "@/components/signvoice/Panel";
import { StatusPill } from "@/components/signvoice/StatusPill";
import { KeyboardHints, type Shortcut } from "@/components/signvoice/KeyboardHints";
import {
  CpuIcon,
  SpeakIcon,
  ShieldCheckIcon,
  CameraOffIcon,
  AlertTriangleIcon,
  SparkIcon,
} from "@/components/signvoice/Icons";
import type { RecognitionMode } from "@/services/types";

const GLOBAL_SHORTCUTS: Shortcut[] = [
  { keys: ["1"], label: "Letter mode" },
  { keys: ["2"], label: "Word mode" },
  { keys: ["G"], label: "Workspace" },
  { keys: ["H"], label: "History" },
  { keys: [","], label: "Settings" },
  { keys: ["?"], label: "Help" },
];

export function SettingsScreen() {
  const { settings, status, updateSettings, updateSpeech, resetSettings } = useSignVoiceStore();
  const cameras = status?.cameras ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Camera */}
      <Panel>
        <PanelHeader
          title="Camera"
          subtitle="Webcam selection and preview preferences"
          icon={<CameraOffIcon size={16} />}
        />
        <PanelBody className="space-y-5">
          <Field label="Camera device" hint="Reported by the local service">
            <Select
              value={settings.cameraId ?? "auto"}
              onValueChange={(v) =>
                updateSettings({ cameraId: v === "auto" ? null : v })
              }
            >
              <SelectTrigger className="w-full bg-[var(--surface-2)]">
                <SelectValue placeholder="Select a camera" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto (default)</SelectItem>
                {cameras.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <ToggleRow
            label="Mirror preview"
            description="Flip the camera horizontally (like a mirror)."
            checked={settings.mirrorPreview}
            onChange={(v) => updateSettings({ mirrorPreview: v })}
          />
          <ToggleRow
            label="Show landmark overlay"
            description="Render MediaPipe hand landmarks on the preview."
            checked={settings.showLandmarksOverlay}
            onChange={(v) => updateSettings({ showLandmarksOverlay: v })}
          />
        </PanelBody>
      </Panel>

      {/* Speech */}
      <Panel>
        <PanelHeader
          title="Text-to-speech"
          subtitle="Offline speech synthesis"
          icon={<SpeakIcon size={16} />}
        />
        <PanelBody className="space-y-5">
          <ToggleRow
            label="Enable speech output"
            description="Read recognized text aloud automatically when speaking."
            checked={settings.speech.enabled}
            onChange={(v) => updateSpeech({ enabled: v })}
          />
          <ToggleRow
            label="Letter confirmation beep"
            description="Play a short tone when a stable letter is added to the text buffer."
            checked={settings.letterBeepEnabled}
            onChange={(v) => updateSettings({ letterBeepEnabled: v })}
          />
          <Field label="Voice" hint="Uses the local offline voices available on this machine">
            <Select
              value={settings.speech.voice}
              onValueChange={(v) => updateSpeech({ voice: v })}
            >
              <SelectTrigger className="w-full bg-[var(--surface-2)]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="system-default">System default</SelectItem>
                <SelectItem value="voice-en-us">English (US) · offline</SelectItem>
                <SelectItem value="voice-en-gb">English (UK) · offline</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <SliderRow
            label="Rate"
            display={`${settings.speech.rate.toFixed(2)}×`}
            value={settings.speech.rate}
            min={0.5}
            max={2}
            step={0.05}
            onChange={(v) => updateSpeech({ rate: v })}
          />
          <SliderRow
            label="Volume"
            display={`${Math.round(settings.speech.volume * 100)}%`}
            value={settings.speech.volume}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => updateSpeech({ volume: v })}
          />
        </PanelBody>
      </Panel>

      {/* Appearance + default mode */}
      <Panel>
        <PanelHeader
          title="Appearance & defaults"
          subtitle="Default mode and contrast"
          icon={<SparkIcon size={16} />}
        />
        <PanelBody className="space-y-5">
          <Field label="Default mode" hint="Used when recognition starts without an explicit mode">
            <div className="flex gap-2">
              {(["letter", "word"] as RecognitionMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => updateSettings({ defaultMode: m })}
                  className={cn(
                    "flex-1 rounded-lg border px-3 py-2 text-[13px] font-medium capitalize transition-colors",
                    settings.defaultMode === m
                      ? m === "letter"
                        ? "border-[var(--teal)]/40 bg-[var(--teal)]/15 text-[var(--teal)]"
                        : "border-[var(--amber)]/40 bg-[var(--amber)]/15 text-[var(--amber)]"
                      : "border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  )}
                >
                  {m} mode
                </button>
              ))}
            </div>
          </Field>
          <ToggleRow
            label="High-contrast accents"
            description="Boost accent contrast for low-vision users."
            checked={settings.highContrast}
            onChange={(v) => updateSettings({ highContrast: v })}
          />
          <div className="flex items-center justify-between rounded-lg border border-[var(--hairline)] bg-[var(--surface-2)] px-3 py-2.5">
            <span className="text-[12px] text-[var(--ink-soft)]">Theme</span>
            <StatusPill tone="muted">Graphite dark (system)</StatusPill>
          </div>
        </PanelBody>
      </Panel>

      {/* Privacy + reset */}
      <Panel>
        <PanelHeader
          title="Privacy & offline"
          subtitle="Everything stays on this device"
          icon={<ShieldCheckIcon size={16} />}
        />
        <PanelBody className="space-y-4">
          <PrivacyRow label="Network access" value="Not required" ok />
          <PrivacyRow label="Cloud uploads" value="Never" ok />
          <PrivacyRow label="Model inference" value="Local CPU / GPU" ok />
          <PrivacyRow label="Stored history" value="This device only" ok />
          <div className="mt-2 rounded-lg border border-[var(--amber)]/30 bg-[var(--amber)]/[0.06] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--ink-soft)]">
            <AlertTriangleIcon size={14} className="mb-0.5 mr-1 inline text-[var(--amber)]" />
            The local Python service handles camera, recognition, and speech on this device.
          </div>
          <div className="flex justify-end pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => resetSettings()}
              className="border-[var(--hairline-strong)] text-[var(--ink-soft)] hover:text-[var(--coral)]"
            >
              Reset to defaults
            </Button>
          </div>
        </PanelBody>
      </Panel>

      {/* Keyboard shortcuts */}
      <Panel className="lg:col-span-2">
        <PanelHeader
          title="Keyboard shortcuts"
          subtitle="Navigate and control SignVoice without the mouse"
          icon={<CpuIcon size={16} />}
        />
        <PanelBody>
          <KeyboardHints shortcuts={GLOBAL_SHORTCUTS} title="Global" />
        </PanelBody>
      </Panel>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-[var(--ink)]">{label}</span>
        {hint ? (
          <span className="text-[11px] text-[var(--ink-faint)]">{hint}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="text-[13px] font-medium text-[var(--ink)]">{label}</div>
        {description ? (
          <div className="text-[12px] text-[var(--ink-faint)]">{description}</div>
        ) : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function SliderRow({
  label,
  display,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  display: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-[var(--ink)]">{label}</span>
        <span className="font-mono text-[12px] text-[var(--ink-soft)]">{display}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(vals) => onChange(vals[0])}
        className="py-1"
      />
    </div>
  );
}

function PrivacyRow({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok?: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2 last:border-0 last:pb-0">
      <span className="text-[12px] text-[var(--ink-soft)]">{label}</span>
      <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink)]">
        {value}
        {ok ? (
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--teal)]" />
        ) : null}
      </span>
    </div>
  );
}
