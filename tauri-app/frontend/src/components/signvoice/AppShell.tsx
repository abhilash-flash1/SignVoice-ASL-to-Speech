"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { StatusPill } from "./StatusPill";
import { SpeakingWaveform, ShieldCheckIcon, WifiOffIcon, CpuIcon } from "./Icons";
import { signVoiceApi } from "@/services";
import { useSignVoiceStore, type ScreenId } from "@/store/useSignVoiceStore";
import type { CameraStatus, ConnectionStatus } from "@/services/types";

interface NavItem {
  id: ScreenId;
  label: string;
  hint: string;
  icon: React.ReactNode;
}

function connectionTone(c: ConnectionStatus) {
  if (c === "online") return { tone: "teal" as const, label: "Service online" };
  if (c === "degraded") return { tone: "amber" as const, label: "Service degraded" };
  if (c === "connecting") return { tone: "amber" as const, label: "Connecting…" };
  return { tone: "coral" as const, label: "Service offline" };
}

function cameraTone(c: CameraStatus) {
  switch (c) {
    case "running":
      return { tone: "teal" as const, label: "Camera live" };
    case "starting":
      return { tone: "amber" as const, label: "Camera starting" };
    case "stopping":
      return { tone: "amber" as const, label: "Camera stopping" };
    case "unavailable":
      return { tone: "coral" as const, label: "Camera unavailable" };
    case "denied":
      return { tone: "coral" as const, label: "Camera denied" };
    case "error":
      return { tone: "coral" as const, label: "Camera error" };
    default:
      return { tone: "muted" as const, label: "Camera off" };
  }
}

export function AppShell({
  nav,
  children,
}: {
  nav: NavItem[];
  children: React.ReactNode;
}) {
  const { status, isSpeaking, settings } = useSignVoiceStore();
  const connection = status?.connection ?? "connecting";
  const camera = status?.camera ?? "unknown";
  const cTone = connectionTone(connection);
  const camTone = cameraTone(camera);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background bg-spotlight text-foreground">
      {/* Sidebar */}
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] md:flex">
        <div className="flex h-16 items-center px-5">
          <Logo size={30} withWordmark />
        </div>
        <div className="mx-3 mb-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-faint)]">
              <ShieldCheckIcon size={13} className="text-[var(--teal)]" /> Offline
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-faint)]">v0.9</span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[var(--ink-faint)]">
            No network required. Audio + vision processed locally.
          </p>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2">
          <SidebarNav nav={nav} />
        </nav>
        <div className="border-t border-[var(--sidebar-border)] p-3">
          <div className="flex flex-col gap-1.5">
            <StatusPill tone={cTone.tone} dot pulse={connection === "online" || connection === "connecting"}>
              {cTone.label}
            </StatusPill>
            <StatusPill tone={camTone.tone} dot>
              {camTone.label}
            </StatusPill>
            {isSpeaking ? (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--teal)]/30 bg-[var(--teal-dim)]/40 px-2.5 py-1.5">
                <SpeakingWaveform active />
                <span className="text-[11px] font-medium text-[var(--teal)]">Speaking…</span>
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar nav={nav} />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-5 py-6 md:px-8 md:py-8">
            {children}
          </div>
        </main>
        <FooterBar />
      </div>
    </div>
  );
}

function SidebarNav({ nav }: { nav: NavItem[] }) {
  const { screen, setScreen } = useSignVoiceStore();
  return (
    <ul className="flex flex-col gap-0.5">
      {nav.map((item, idx) => {
        const active = screen === item.id;
        const isWelcome = idx === 0;
        const groupLabel = isWelcome ? "Start" : idx <= 3 ? "Workspace" : "Manage";
        const showGroup = idx === 0 || idx === 1 || idx === 4;
        return (
          <li key={item.id}>
            {showGroup ? (
              <div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                {groupLabel}
              </div>
            ) : null}
            <button
              onClick={() => setScreen(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                active
                  ? "bg-[var(--teal)]/12 text-[var(--ink)]"
                  : "text-[var(--ink-soft)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-md border transition-colors",
                  active
                    ? "border-[var(--teal)]/40 bg-[var(--teal)]/15 text-[var(--teal)]"
                    : "border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-faint)] group-hover:text-[var(--ink-soft)]"
                )}
              >
                {item.icon}
              </span>
              <span className="flex-1">
                <span className="block text-[13px] font-medium leading-tight">
                  {item.label}
                </span>
                <span className="block text-[11px] leading-tight text-[var(--ink-faint)]">
                  {item.hint}
                </span>
              </span>
              {active ? (
                <span className="h-5 w-1 rounded-full bg-[var(--teal)]" />
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function TopBar({ nav }: { nav: NavItem[] }) {
  const { screen, status } = useSignVoiceStore();
  const current = nav.find((n) => n.id === screen) ?? nav[0];
  const mode = status?.mode ?? "letter";
  const phase = status?.phase;
  const recognizing = status?.recognizing ?? false;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[var(--hairline-strong)] bg-[var(--surface)]/80 px-5 backdrop-blur md:px-8">
      <div className="flex items-center gap-3">
        {/* Mobile logo */}
        <div className="md:hidden">
          <Logo size={26} />
        </div>
        <div className="hidden md:block">
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-faint)]">
            SignVoice
          </div>
          <h1 className="text-[15px] font-semibold tracking-tight text-[var(--ink)]">
            {current.label}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {recognizing ? (
          <StatusPill tone={mode === "letter" ? "teal" : "amber"} dot pulse>
            {mode === "letter" ? "Letter mode" : "Word mode"} · {phase}
          </StatusPill>
        ) : null}
        <ModeChip />
        <AdapterChip />
      </div>
    </header>
  );
}

function ModeChip() {
  const { status } = useSignVoiceStore();
  const mode = status?.mode;
  if (!mode) return null;
  return (
    <div className="hidden items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-soft)] sm:flex">
      <CpuIcon size={13} className="text-[var(--ink-faint)]" />
      {mode === "letter" ? "Random Forest · A–Z" : "LSTM · 60-frame"}
    </div>
  );
}

function AdapterChip() {
  // Identify whether this run is backed by the sample preview or Python.
  const isMock = signVoiceApi.isMock;
  return (
    <div className={cn("flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium", isMock ? "border-[var(--amber)]/30 bg-[var(--amber)]/10 text-[var(--amber)]" : "border-[var(--teal)]/30 bg-[var(--teal)]/10 text-[var(--teal)]")}>
      {isMock ? <WifiOffIcon size={13} /> : <CpuIcon size={13} />}
      {isMock ? "Mock adapter · preview" : "Python models · local"}
    </div>
  );
}

function FooterBar() {
  const { status } = useSignVoiceStore();
  const m = status?.modelsLoaded;
  return (
    <footer className="flex h-9 shrink-0 items-center justify-between gap-4 border-t border-[var(--hairline-strong)] bg-[var(--surface)] px-5 text-[11px] text-[var(--ink-faint)] md:px-8">
      <div className="flex items-center gap-4">
        <span>
          Models:{" "}
          <span className={m?.letter ? "text-[var(--teal)]" : "text-[var(--coral)]"}>
            RF{m?.letter ? " ✓" : " ·"}
          </span>
          {"  "}
          <span className={m?.word ? "text-[var(--teal)]" : "text-[var(--coral)]"}>
            LSTM{m?.word ? " ✓" : " ·"}
          </span>
        </span>
        <span className="hidden sm:inline">·</span>
        <span className="hidden sm:inline">MediaPipe landmarks · 21 nodes · offline</span>
      </div>
      <div className="flex items-center gap-3">
        <span>SignVoice — offline assistive speech</span>
      </div>
    </footer>
  );
}
