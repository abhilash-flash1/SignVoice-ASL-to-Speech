"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { LogoMark } from "@/components/signvoice/Logo";
import { StatusPill } from "@/components/signvoice/StatusPill";
import {
  HandIcon,
  SpeakIcon,
  ShieldCheckIcon,
  CpuIcon,
  WaveIcon,
  LetterCubeIcon,
  WordStackIcon,
} from "@/components/signvoice/Icons";
import { Panel } from "@/components/signvoice/Panel";
import { signVoiceApi } from "@/services";

export function WelcomeScreen() {
  const { setScreen, status, history, startCamera } = useSignVoiceStore();
  const camera = status?.camera;
  const recent = history.slice(0, 3);
  const isMock = signVoiceApi.isMock;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      {/* Hero */}
      <Panel className="relative overflow-hidden">
        <div className="absolute inset-0 bg-dotgrid opacity-40" aria-hidden />
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[var(--teal)]/10 blur-3xl" aria-hidden />
        <div className="relative p-8 md:p-10">
          <div className="flex items-center gap-2">
            <StatusPill tone={status?.connection === "online" ? "teal" : "amber"} dot pulse={status?.connection === "online"}>
              {status?.connection === "online" ? "Local service online" : "Connecting to local service"}
            </StatusPill>
            <StatusPill tone={isMock ? "amber" : "teal"}>{isMock ? "Preview mode" : "On-device mode"}</StatusPill>
          </div>

          <div className="mt-6 flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-2xl border border-[var(--hairline-strong)] bg-[var(--surface-2)]">
              <LogoMark size={40} />
            </div>
            <div>
              <h1 className="text-[34px] font-semibold leading-none tracking-tight text-[var(--ink)]">
                SignVoice
              </h1>
              <p className="mt-1 text-[13px] uppercase tracking-[0.2em] text-[var(--ink-faint)]">
                Offline sign-language → speech
              </p>
            </div>
          </div>

          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-[var(--ink-soft)] text-balance">
            SignVoice turns sign language into letters, words, and spoken
            text — entirely on this device. Letter mode recognizes the ASL
            alphabet; word mode recognizes trained gestures. Everything runs
            locally: no uploads, no cloud, no microphone required beyond your
            webcam.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={() => {
                setScreen("workspace");
                void startCamera().catch(() => undefined);
              }}
              className="gap-2 bg-[var(--teal)] px-6 text-[var(--background)] hover:bg-[var(--teal-soft)]"
            >
              <HandIcon size={18} /> Start SignVoice
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setScreen("letter")}
              className="gap-2 border-[var(--hairline-strong)] text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              <LetterCubeIcon size={18} /> Letter mode
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setScreen("word")}
              className="gap-2 border-[var(--hairline-strong)] text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              <WordStackIcon size={18} /> Word mode
            </Button>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-[var(--hairline)] pt-6">
            <Stat icon={<ShieldCheckIcon size={16} />} label="Privacy" value="100% on-device" />
            <Stat icon={<CpuIcon size={16} />} label="Models" value="RF + LSTM" />
            <Stat icon={<WaveIcon size={16} />} label="Speech" value="Offline TTS" />
          </div>
        </div>
      </Panel>

      {/* Right column: status + recent activity */}
      <div className="flex flex-col gap-6">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-4">
            <div className="text-[13px] font-semibold tracking-tight text-[var(--ink)]">
              System status
            </div>
            <SpeakIcon size={16} className="text-[var(--teal)]" />
          </div>
          <div className="grid grid-cols-2 gap-px bg-[var(--hairline)]">
            <StatusCell
              title="Connection"
              value={status?.connection ?? "connecting"}
              tone={
                status?.connection === "online"
                  ? "teal"
                  : status?.connection === "offline"
                    ? "coral"
                    : "amber"
              }
            />
            <StatusCell
              title="Camera"
              value={camera === "running" ? "Live" : camera === "stopped" || !camera ? "Off" : camera}
              tone={
                camera === "running"
                  ? "teal"
                  : camera === "denied" || camera === "unavailable" || camera === "error"
                    ? "coral"
                    : "muted"
              }
            />
            <StatusCell
              title="Active mode"
              value={status?.mode === "word" ? "Word (LSTM)" : "Letter (RF)"}
              tone={status?.mode === "word" ? "amber" : "teal"}
            />
            <StatusCell
              title="Adapter"
              value={isMock ? "Mock (preview)" : status?.connection === "online" ? "Python (local)" : "Service offline"}
              tone={isMock ? "amber" : status?.connection === "online" ? "teal" : "coral"}
            />
          </div>
          <div className="px-5 py-4 text-[12px] leading-relaxed text-[var(--ink-faint)]">
            {isMock
              ? "The interface is using sample preview data; no recognition model is running."
              : "The desktop UI is connected to the local Python service. Camera and models start only when you choose to begin."}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-4">
            <div className="text-[13px] font-semibold tracking-tight text-[var(--ink)]">
              Recent activity
            </div>
            <button
              onClick={() => setScreen("history")}
              className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--teal)] hover:underline"
            >
              View all
            </button>
          </div>
          {recent.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[var(--ink-faint)]">
              No activity yet. Recognized text will appear here.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--hairline)]">
              {recent.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-md border text-[10px] font-bold uppercase ${
                        h.mode === "word"
                          ? "border-[var(--amber)]/30 bg-[var(--amber)]/10 text-[var(--amber)]"
                          : "border-[var(--teal)]/30 bg-[var(--teal)]/10 text-[var(--teal)]"
                      }`}
                    >
                      {h.mode === "word" ? "W" : "L"}
                    </span>
                    <span className="font-mono text-[13px] text-[var(--ink)]">
                      {h.text}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--ink-faint)]">
                    {relative(h.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="overflow-hidden">
          <div className="border-b border-[var(--hairline)] px-5 py-4 text-[13px] font-semibold tracking-tight text-[var(--ink)]">
            How it works
          </div>
          <ol className="px-5 py-4 text-[13px] leading-relaxed text-[var(--ink-soft)]">
            <li className="flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--teal)]/15 text-[11px] font-bold text-[var(--teal)]">1</span>
              Position one hand in the camera frame.
            </li>
            <li className="mt-2 flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--teal)]/15 text-[11px] font-bold text-[var(--teal)]">2</span>
              MediaPipe extracts 21 hand landmarks per frame.
            </li>
            <li className="mt-2 flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--teal)]/15 text-[11px] font-bold text-[var(--teal)]">3</span>
              Letters (RF) or words (LSTM) are predicted and assembled into text.
            </li>
            <li className="mt-2 flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--teal)]/15 text-[11px] font-bold text-[var(--teal)]">4</span>
              Speak the buffer aloud with offline TTS.
            </li>
          </ol>
        </Panel>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-faint)]">
        {icon}
        {label}
      </span>
      <span className="text-[13px] font-medium text-[var(--ink)]">{value}</span>
    </div>
  );
}

function StatusCell({
  title,
  value,
  tone,
}: {
  title: string;
  value: string;
  tone: "teal" | "amber" | "coral" | "muted";
}) {
  const color =
    tone === "teal"
      ? "text-[var(--teal)]"
      : tone === "amber"
        ? "text-[var(--amber)]"
        : tone === "coral"
          ? "text-[var(--coral)]"
          : "text-[var(--ink-soft)]";
  return (
    <div className="bg-[var(--surface)] px-5 py-3.5">
      <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-faint)]">
        {title}
      </div>
      <div className={`mt-1 text-[14px] font-semibold capitalize ${color}`}>{value}</div>
    </div>
  );
}

function relative(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
