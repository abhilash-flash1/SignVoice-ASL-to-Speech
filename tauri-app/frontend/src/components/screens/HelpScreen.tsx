"use client";

import * as React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useSignVoiceStore } from "@/store/useSignVoiceStore";
import { Panel, PanelHeader, PanelBody } from "@/components/signvoice/Panel";
import { StatusPill } from "@/components/signvoice/StatusPill";
import {
  LetterCubeIcon,
  WordStackIcon,
  CameraOffIcon,
  ShieldCheckIcon,
  GaugeIcon,
  AlertTriangleIcon,
  SparkIcon,
} from "@/components/signvoice/Icons";
import { ErrorStateGallery } from "@/components/signvoice/ErrorBanner";

interface Faq {
  q: string;
  a: React.ReactNode;
  group: "letter" | "word" | "camera" | "confidence" | "troubleshoot" | "privacy";
}

const FAQS: Faq[] = [
  // Letter
  {
    group: "letter",
    q: "How do I use Letter Mode?",
    a: "Select Letter Mode, position one hand in the camera frame, and form an ASL letter (A–Z). Keep the gesture steady. Once the model reports a stable prediction for several frames, the letter is committed to the text buffer automatically.",
  },
  {
    group: "letter",
    q: "Why does a letter take a moment to appear?",
    a: "SignVoice waits for the prediction to stabilize across consecutive frames before committing it. This prevents flicker and false letters from being written as text. The stabilization progress bar shows how close the current letter is to being committed.",
  },
  // Word
  {
    group: "word",
    q: "How do I use Word Mode?",
    a: "Select Word Mode, then perform one of the trained gestures (help, no, nothing, sorry, yes). The LSTM model collects a 60-frame sequence — about two seconds of motion — before scoring it. Keep your gesture smooth and consistent across the whole window.",
  },
  {
    group: "word",
    q: "Why does Word Mode need a sequence?",
    a: "Words are dynamic gestures, not static handshapes. The LSTM was trained on 60-frame windows of 126 landmarks (21 landmarks × 3 axes × 2 hands worth of features). A single frame is not enough; the model needs the motion over time.",
  },
  {
    group: "word",
    q: "Can both modes run at once?",
    a: "No. The Random Forest (letter) and LSTM (word) models share the same webcam and must not run simultaneously. Switching modes stops any active recognition first.",
  },
  // Camera
  {
    group: "camera",
    q: "How should I position the camera?",
    a: "Place the webcam at roughly chest-to-eye level, about an arm’s length from your hand. Keep your whole hand — fingertips to wrist — inside the frame. A plain, uncluttered background helps landmark detection.",
  },
  {
    group: "camera",
    q: "What lighting works best?",
    a: "Use soft, even, front-facing light. Avoid strong backlight from windows and harsh overhead shadows. Daylight-balanced light near the camera gives the cleanest hand silhouettes for MediaPipe.",
  },
  {
    group: "camera",
    q: "What if no hand is detected?",
    a: "Center your hand, spread your fingers slightly, and make sure the palm faces the camera. The interface shows a “No hand detected” hint with recovery tips when tracking is lost.",
  },
  // Confidence
  {
    group: "confidence",
    q: "What does the confidence number mean?",
    a: "Confidence is the model’s reported probability for the top prediction, between 0 and 1. Higher is better. In Letter Mode, stability measures how settled that prediction is across frames — a letter is only committed once stability is high.",
  },
  {
    group: "confidence",
    q: "What if confidence is low?",
    a: "Low confidence usually means the gesture is ambiguous, partial, or outside the training distribution. Slow down, face the palm to the camera, and improve lighting. Word Mode reports low confidence until the full 60-frame window is collected.",
  },
  // Troubleshoot
  {
    group: "troubleshoot",
    q: "The camera won’t start",
    a: "Check that no other application is using the webcam, then start recognition again. If the camera is reported as unavailable or denied, close other video apps and confirm camera access for SignVoice in your system privacy settings.",
  },
  {
    group: "troubleshoot",
    q: "Speech doesn’t play",
    a: "Confirm your system volume is up and that the speech output toggle is on in Settings. Offline TTS depends on local voices; if none are installed, install a system voice pack. The Speak button is disabled while speech is already playing.",
  },
  {
    group: "troubleshoot",
    q: "Predictions feel wrong",
    a: "Improve lighting and hand framing first. For Letter Mode, hold each gesture a beat longer so stability can rise. For Word Mode, make the full gesture motion clearly and consistently across the whole 60-frame window.",
  },
  // Privacy
  {
    group: "privacy",
    q: "Is SignVoice really offline?",
    a: "Yes. Vision (MediaPipe landmarks), inference (Random Forest + LSTM), and speech (offline TTS) run locally through the Python service. Video, audio, and text are not sent to a cloud service.",
  },
  {
    group: "privacy",
    q: "Where is my history stored?",
    a: "Recognition history is kept only on this device for the current session. Settings are stored locally in your browser. There is no account and no cloud sync.",
  },
];

const GROUPS: { id: Faq["group"]; label: string; icon: React.ReactNode }[] = [
  { id: "letter", label: "Letter Mode", icon: <LetterCubeIcon size={15} /> },
  { id: "word", label: "Word Mode", icon: <WordStackIcon size={15} /> },
  { id: "camera", label: "Camera & lighting", icon: <CameraOffIcon size={15} /> },
  { id: "confidence", label: "Confidence", icon: <GaugeIcon size={15} /> },
  { id: "troubleshoot", label: "Troubleshooting", icon: <AlertTriangleIcon size={15} /> },
  { id: "privacy", label: "Privacy & offline", icon: <ShieldCheckIcon size={15} /> },
];

export function HelpScreen() {
  return (
    <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
      {/* Intro + status */}
      <div className="flex flex-col gap-6">
        <Panel className="relative overflow-hidden">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[var(--teal)]/10 blur-3xl" aria-hidden />
          <PanelBody className="relative">
            <div className="flex items-center gap-2">
              <SparkIcon size={16} className="text-[var(--teal)]" />
              <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Help & usage
              </span>
            </div>
            <h2 className="mt-3 text-[22px] font-semibold tracking-tight text-[var(--ink)]">
              Using SignVoice
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-soft)]">
              SignVoice converts sign language into letters, words, and spoken
              text — entirely on this device. This guide covers both modes,
              camera setup, confidence, troubleshooting, and privacy.
            </p>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Quick start" subtitle="Three steps" />
          <PanelBody>
            <ol className="flex flex-col gap-3">
              <Step n={1} title="Pick a mode" desc="Letter (A–Z) or Word (trained gestures)." />
              <Step n={2} title="Frame your hand" desc="Palm to camera, even light, plain background." />
              <Step n={3} title="Start & speak" desc="Start recognition, then press Speak to read text aloud." />
            </ol>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Offline guarantees" icon={<ShieldCheckIcon size={16} />} />
          <PanelBody className="space-y-2.5">
            <Guarantee label="No network required" ok />
            <Guarantee label="No cloud uploads" ok />
            <Guarantee label="No account or telemetry" ok />
            <Guarantee label="Python service · local" ok />
          </PanelBody>
        </Panel>
      </div>

      {/* FAQ accordion */}
      <Panel>
        <PanelHeader
          title="Frequently asked questions"
          subtitle="Grouped by topic"
          icon={<SparkIcon size={16} />}
          right={<StatusPill tone="teal">15 guides</StatusPill>}
        />
        <PanelBody>
          <Accordion type="multiple" defaultValue={["g-letter"]} className="w-full">
            {GROUPS.map((g) => {
              const items = FAQS.filter((f) => f.group === g.id);
              return (
                <AccordionItem
                  key={g.id}
                  value={`g-${g.id}`}
                  className="border-b border-[var(--hairline)] last:border-0"
                >
                  <AccordionTrigger className="py-4 text-left hover:no-underline">
                    <span className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 place-items-center rounded-md border border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--teal)]">
                        {g.icon}
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--ink)]">
                        {g.label}
                      </span>
                      <span className="rounded-full bg-[var(--surface-3)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-faint)]">
                        {items.length}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-[13px] leading-relaxed text-[var(--ink-soft)]">
                    <div className="space-y-4 pl-9">
                      {items.map((f, i) => (
                        <div key={i}>
                          <div className="text-[13px] font-medium text-[var(--ink)]">
                            {f.q}
                          </div>
                          <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-soft)]">
                            {f.a}
                          </p>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </PanelBody>
      </Panel>

      {/* Error & status states reference */}
      <Panel className="lg:col-span-2">
        <PanelHeader
          title="Error & status states"
          subtitle="What each state means and how to recover"
          icon={<AlertTriangleIcon size={16} />}
          right={<StatusPill tone="amber">8 states</StatusPill>}
        />
        <PanelBody>
          <ErrorStateGallery />
        </PanelBody>
      </Panel>
    </div>
  );
}

function Step({ n, title, desc }: { n: number; title: string; desc: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--teal)]/15 text-[11px] font-bold text-[var(--teal)]">
        {n}
      </span>
      <div>
        <div className="text-[13px] font-medium text-[var(--ink)]">{title}</div>
        <div className="text-[12px] text-[var(--ink-faint)]">{desc}</div>
      </div>
    </li>
  );
}

function Guarantee({ label, ok, warn }: { label: string; ok?: boolean; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2 last:border-0 last:pb-0">
      <span className="text-[12px] text-[var(--ink-soft)]">{label}</span>
      {ok ? (
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--teal)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--teal)]" /> Yes
        </span>
      ) : warn ? (
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--amber)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--amber)]" /> Preview only
        </span>
      ) : null}
    </div>
  );
}
