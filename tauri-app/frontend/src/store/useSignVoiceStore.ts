"use client";

/**
 * SignVoice — UI store
 * ============================================================
 * Holds the screen the user is viewing, the live status snapshot,
 * history, settings, and the small bit of derived UI state needed
 * across screens. It subscribes to the adapter and mirrors status
 * into React-friendly state.
 *
 * Visual file — but the only place that calls the adapter imperatively
 * for the *whole app*. Screens can dispatch actions from here.
 */

import { create } from "zustand";
import { signVoiceApi } from "@/services";
import type {
  AppSettings,
  AppStatus,
  HistoryItem,
  Prediction,
  RecognitionMode,
} from "@/services/types";
import { defaultSettings } from "@/services/mockAdapter";
import { playLetterCommitBeep } from "@/lib/letterFeedback";

export type ScreenId =
  | "welcome"
  | "workspace"
  | "letter"
  | "word"
  | "history"
  | "settings"
  | "help";

interface SignVoiceState {
  // navigation
  screen: ScreenId;

  // live status mirrored from adapter
  status: AppStatus | null;
  prediction: Prediction | null;
  statusError: string | null;
  loadingStatus: boolean;

  // data
  history: HistoryItem[];
  settings: AppSettings;

  // transient UI flags
  isSpeaking: boolean;
  busyAction: string | null;

  // actions
  setScreen: (s: ScreenId) => void;
  refresh: () => Promise<void>;
  startCamera: () => Promise<void>;
  stopCamera: () => Promise<void>;
  startRecognition: (mode?: RecognitionMode) => Promise<void>;
  stopRecognition: () => Promise<void>;
  switchMode: (mode: RecognitionMode) => Promise<void>;
  speak: (text: string, options?: { recordHistory?: boolean }) => Promise<void>;
  clearBuffer: () => Promise<void>;
  deleteLast: () => Promise<void>;
  insertSpace: () => Promise<void>;
  clearHistory: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateSpeech: (patch: Partial<AppSettings["speech"]>) => void;
  resetSettings: () => void;
}

const STORAGE_KEY = "signvoice.settings.v1";

function loadSettings(): AppSettings {
  if (typeof window === "undefined") return defaultSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings();
    return { ...defaultSettings(), ...JSON.parse(raw) };
  } catch {
    return defaultSettings();
  }
}

function saveSettings(s: AppSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore quota errors */
  }
}

export const useSignVoiceStore = create<SignVoiceState>((set, get) => {
  let unsubStatus: (() => void) | null = null;
  let unsubPred: (() => void) | null = null;
  let lastLetterCommitSequence: number | null = null;

  const initSubscriptions = () => {
    if (unsubStatus) return;
    if (signVoiceApi.onStatus) {
      unsubStatus = signVoiceApi.onStatus((s) => {
        const sequence = s.letterCommit?.sequence ?? 0;
        if (lastLetterCommitSequence === null) {
          lastLetterCommitSequence = sequence;
        } else if (sequence > lastLetterCommitSequence) {
          lastLetterCommitSequence = sequence;
          if (get().settings.letterBeepEnabled && s.mode === "letter") {
            void playLetterCommitBeep();
          }
        }
        set({
          status: s,
          isSpeaking: s.phase === "speaking",
          statusError: null,
        });
      });
    }
    if (signVoiceApi.onPrediction) {
      unsubPred = signVoiceApi.onPrediction((p) => set({ prediction: p }));
    }
  };

  // Kick off subscriptions on first store use (browser only).
  if (typeof window !== "undefined") {
    initSubscriptions();
  }

  return {
    screen: "welcome",
    status: null,
    prediction: null,
    statusError: null,
    loadingStatus: false,
    history: [],
    settings: loadSettings(),
    isSpeaking: false,
    busyAction: null,

    setScreen: (s) => set({ screen: s }),

    refresh: async () => {
      set({ loadingStatus: true });
      try {
        const [status, history] = await Promise.all([
          signVoiceApi.getStatus(),
          signVoiceApi.getHistory(),
        ]);
        set({
          status,
          history,
          prediction: status.currentPrediction,
          statusError: null,
          loadingStatus: false,
        });
      } catch (e) {
        set({
          statusError:
            e instanceof Error ? e.message : "Unable to reach SignVoice service.",
          loadingStatus: false,
        });
      }
    },

    startCamera: async () => {
      set({ busyAction: "camera" });
      try {
        const { cameraId } = get().settings;
        await signVoiceApi.startCamera(cameraId);
        set({ statusError: null });
      } catch (e) {
        set({ statusError: e instanceof Error ? e.message : "Could not start the camera." });
        throw e;
      } finally {
        set({ busyAction: null });
      }
    },

    stopCamera: async () => {
      set({ busyAction: "camera" });
      try {
        await signVoiceApi.stopCamera();
      } finally {
        set({ busyAction: null });
      }
    },

    startRecognition: async (mode) => {
      set({ busyAction: "recognition" });
      try {
        const target = mode ?? get().status?.mode ?? get().settings.defaultMode;
        await signVoiceApi.startRecognition(target);
        set({ statusError: null });
      } catch (e) {
        set({ statusError: e instanceof Error ? e.message : "Could not start recognition." });
        throw e;
      } finally {
        set({ busyAction: null });
      }
    },

    stopRecognition: async () => {
      set({ busyAction: "recognition" });
      try {
        await signVoiceApi.stopRecognition();
        const history = await signVoiceApi.getHistory();
        set({ history });
      } finally {
        set({ busyAction: null });
      }
    },

    switchMode: async (mode) => {
      set({ busyAction: "mode" });
      try {
        await signVoiceApi.switchMode(mode);
      } finally {
        set({ busyAction: null });
      }
    },

    speak: async (text, options) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const recordHistory = options?.recordHistory ?? true;
      set({ isSpeaking: true, busyAction: "speak" });
      try {
        await signVoiceApi.speakText(trimmed, { recordHistory });
        if (recordHistory) {
          const history = await signVoiceApi.getHistory();
          set({ history });
        }
      } finally {
        set({ isSpeaking: false, busyAction: null });
      }
    },

    clearBuffer: async () => {
      await signVoiceApi.clearBuffer();
    },

    deleteLast: async () => {
      await signVoiceApi.deleteLastCharacter();
    },

    insertSpace: async () => {
      await signVoiceApi.insertSpace();
    },

    clearHistory: async () => {
      await signVoiceApi.clearHistory();
      set({ history: [] });
    },

    updateSettings: (patch) => {
      const next = { ...get().settings, ...patch };
      saveSettings(next);
      set({ settings: next });
    },

    updateSpeech: (patch) => {
      const next = { ...get().settings, speech: { ...get().settings.speech, ...patch } };
      saveSettings(next);
      set({ settings: next });
    },

    resetSettings: () => {
      const fresh = defaultSettings();
      saveSettings(fresh);
      set({ settings: fresh });
    },
  };
});
