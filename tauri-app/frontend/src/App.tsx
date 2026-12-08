import * as React from "react";
import { AppShell } from "@/components/signvoice/AppShell";
import { WelcomeScreen } from "@/components/screens/WelcomeScreen";
import { WorkspaceScreen } from "@/components/screens/WorkspaceScreen";
import { LetterModeScreen } from "@/components/screens/LetterModeScreen";
import { WordModeScreen } from "@/components/screens/WordModeScreen";
import { HistoryScreen } from "@/components/screens/HistoryScreen";
import { SettingsScreen } from "@/components/screens/SettingsScreen";
import { HelpScreen } from "@/components/screens/HelpScreen";
import { useSignVoiceStore, type ScreenId } from "@/store/useSignVoiceStore";
import { letterSpeechText } from "@/lib/speechText";
import {
  HandIcon,
  PulseIcon,
  LetterCubeIcon,
  WordStackIcon,
  ShieldCheckIcon,
  SpeakIcon,
  WaveIcon,
} from "@/components/signvoice/Icons";

const NAV: { id: ScreenId; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: "welcome", label: "Welcome", hint: "Start here", icon: <HandIcon size={15} /> },
  { id: "workspace", label: "Workspace", hint: "Camera & prediction", icon: <PulseIcon size={15} /> },
  { id: "letter", label: "Letter Mode", hint: "ASL A–Z", icon: <LetterCubeIcon size={15} /> },
  { id: "word", label: "Word Mode", hint: "Trained gestures", icon: <WordStackIcon size={15} /> },
  { id: "history", label: "History", hint: "Saved text", icon: <WaveIcon size={15} /> },
  { id: "settings", label: "Settings", hint: "Camera & speech", icon: <SpeakIcon size={15} /> },
  { id: "help", label: "Help", hint: "Usage & privacy", icon: <ShieldCheckIcon size={15} /> },
];

export default function App() {
  const { screen, setScreen, refresh, status, settings, speak, clearBuffer, stopRecognition, deleteLast, insertSpace, switchMode } =
    useSignVoiceStore();

  // Initialize: pull initial status + history on mount.
  React.useEffect(() => {
    refresh();
  }, []);

  // Global keyboard navigation.
  useGlobalShortcuts({
    onKey: (k) => {
      const map: Record<string, () => void> = {
        "1": () => setScreen("letter"),
        "2": () => setScreen("word"),
        g: () => setScreen("workspace"),
        h: () => setScreen("history"),
        ",": () => setScreen("settings"),
        "?": () => setScreen("help"),
        s: () => {
          const tokens = status?.buffer?.tokens ?? [];
          const mode = status?.mode ?? settings.defaultMode;
          const text = mode === "letter"
            ? letterSpeechText(tokens)
            : [...tokens].reverse().find((token) => token.kind === "word")?.value;
          if (text) {
            void speak(text).then(() => mode === "letter" ? clearBuffer() : undefined);
          }
        },
        Escape: () => stopRecognition(),
        Backspace: () => deleteLast(),
        " ": () => insertSpace(),
      };
      map[k]?.();
    },
    onDigit1: () => {
      // switch to letter mode within workspace too
      switchMode("letter");
    },
    onDigit2: () => switchMode("word"),
  });

  return (
    <AppShell nav={NAV}>
      {screen === "welcome" && <WelcomeScreen />}
      {screen === "workspace" && <WorkspaceScreen />}
      {screen === "letter" && <LetterModeScreen />}
      {screen === "word" && <WordModeScreen />}
      {screen === "history" && <HistoryScreen />}
      {screen === "settings" && <SettingsScreen />}
      {screen === "help" && <HelpScreen />}
    </AppShell>
  );
}

/**
 * Lightweight global keyboard shortcut hook.
 * Ignores keys when the user is typing in an input/select/textarea.
 */
function useGlobalShortcuts(opts: {
  onKey: (k: string) => void;
  onDigit1?: () => void;
  onDigit2?: () => void;
}) {
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      const key = e.key;
      // Backspace / space are special — only handle when not in a field.
      if (key === "Backspace") {
        e.preventDefault();
        opts.onKey("Backspace");
        return;
      }
      if (key === " ") {
        e.preventDefault();
        opts.onKey(" ");
        return;
      }
      if (key === "Escape") {
        opts.onKey("Escape");
        return;
      }
      // Single-char shortcuts (case-insensitive letters / digits / punctuation)
      if (key.length === 1) {
        opts.onKey(key.toLowerCase());
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [opts.onKey, opts.onDigit1, opts.onDigit2]);
}
