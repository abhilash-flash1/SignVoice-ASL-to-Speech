"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { Panel, PanelHeader, PanelBody } from "@/components/signvoice/Panel";
import { EmptyState } from "@/components/signvoice/EmptyState";
import {
  SpeakIcon,
  ShieldCheckIcon,
  WordStackIcon,
  LetterCubeIcon,
} from "@/components/signvoice/Icons";

export function HistoryScreen() {
  const { history, speak, clearHistory, isSpeaking } = useSignVoiceStore();
  const [copied, setCopied] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<"all" | "letter" | "word">("all");

  const filtered = history.filter((h) => filter === "all" || h.mode === filter);

  const copy = async (text: string) => {
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="grid gap-6">
      <Panel>
        <PanelHeader
          title="Recognition history"
          subtitle="Previously recognized text, words, and letters"
          icon={<ShieldCheckIcon size={16} />}
          right={
            <div className="flex items-center gap-2">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
                All
              </FilterChip>
              <FilterChip active={filter === "letter"} onClick={() => setFilter("letter")}>
                Letters
              </FilterChip>
              <FilterChip active={filter === "word"} onClick={() => setFilter("word")}>
                Words
              </FilterChip>
              {history.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => clearHistory()}
                  className="text-[12px] text-[var(--coral)] hover:bg-[var(--coral)]/10"
                >
                  Clear all
                </Button>
              ) : null}
            </div>
          }
        />
        {filtered.length === 0 ? (
          <PanelBody>
            <EmptyState
              icon={<LetterCubeIcon size={20} />}
              title="No history yet"
              description="As you recognize letters and words, completed text is saved here. Speak it again, copy it, or clear it."
            />
          </PanelBody>
        ) : (
          <ul className="divide-y divide-[var(--hairline)]">
            {filtered.map((h) => (
              <li
                key={h.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "grid h-8 w-8 shrink-0 place-items-center rounded-md border text-[11px] font-bold uppercase",
                      h.mode === "word"
                        ? "border-[var(--amber)]/30 bg-[var(--amber)]/10 text-[var(--amber)]"
                        : "border-[var(--teal)]/30 bg-[var(--teal)]/10 text-[var(--teal)]"
                    )}
                  >
                    {h.mode === "word" ? <WordStackIcon size={15} /> : <LetterCubeIcon size={15} />}
                  </span>
                  <div>
                    <div className="font-mono text-[15px] text-[var(--ink)]">
                      {h.text}
                    </div>
                    <div className="text-[11px] text-[var(--ink-faint)]">
                      {new Date(h.at).toLocaleString()} · {h.mode} mode
                      {h.spoken ? " · spoken" : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copy(h.text)}
                    className="text-[12px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  >
                    {copied === h.text ? "Copied" : "Copy"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => speak(h.text, { recordHistory: false })}
                    disabled={isSpeaking}
                    className="gap-1.5 text-[12px] text-[var(--teal)] hover:bg-[var(--teal)]/10"
                  >
                    <SpeakIcon size={14} /> Speak again
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-lg border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] transition-colors",
        active
          ? "border-[var(--teal)]/40 bg-[var(--teal)]/15 text-[var(--teal)]"
          : "border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-faint)] hover:text-[var(--ink-soft)]"
      )}
    >
      {children}
    </button>
  );
}
