/**
 * SignVoice — Mock API Adapter (PREVIEW ONLY)
 * ============================================================
 *
 * ⚠️  THIS ADAPTER IS A PREVIEW-ONLY MOCK. IT DOES NOT CALL ANY REAL
 *     MACHINE-LEARNING MODEL. Every prediction returned here is SAMPLE
 *     DATA generated locally so the UI can be demonstrated without the
 *     offline Python service.
 *
 * The real integration is the local Python service that wraps:
 *   - Random Forest letter model (A–Z) + MediaPipe landmarks
 *   - LSTM word model (60 frames × 126 features)
 *   - Offline TTS
 *
 * To replace this mock with the real backend, implement `SignVoiceApi`
 * (see ./types.ts) against the Python HTTP service and swap the export
 * in ./index.ts. Nothing in the UI layer should change.
 *
 * INTEGRATION POINT — not a visual file.
 */

import type {
  AppStatus,
  AppSettings,
  CameraStatus,
  HistoryItem,
  Prediction,
  RecognitionMode,
  SignVoiceApi,
  TextBuffer,
} from "./types";
import { LETTER_ALPHABET, WORD_MODE_VOCABULARY } from "./types";

const MOCK_ADAPTER_ID = "mock";
const MOCK_DELAY = 220; // ms — keeps async signatures honest

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
function now(): number {
  return Date.now();
}
function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ---------------------------------------------------------------------------
// In-memory mock state
// ---------------------------------------------------------------------------

interface MockRuntime {
  connection: AppStatus["connection"];
  camera: CameraStatus;
  mode: RecognitionMode;
  phase: AppStatus["phase"];
  recognizing: boolean;
  cameras: { id: string; label: string }[];
  buffer: TextBuffer;
  history: HistoryItem[];
  prediction: Prediction | null;
  sequenceProgress: number;
  sessionSeconds: number;
  handDetected: boolean;
  speaking: boolean;
  modelsLoaded: { letter: boolean; word: boolean };
}

function emptyBuffer(): TextBuffer {
  return { text: "", tokens: [], updatedAt: now() };
}

function makeDefaultSettings(): AppSettings {
  return {
    defaultMode: "letter",
    cameraId: null,
    mirrorPreview: true,
    showLandmarksOverlay: true,
    highContrast: false,
    letterBeepEnabled: true,
    speech: {
      enabled: true,
      rate: 1.0,
      volume: 0.9,
      voice: "system-default",
    },
  };
}

const STARTER_HISTORY: HistoryItem[] = [
  {
    id: uid(),
    text: "HELLO",
    mode: "letter",
    at: now() - 1000 * 60 * 14,
    spoken: true,
  },
  {
    id: uid(),
    text: "help",
    mode: "word",
    at: now() - 1000 * 60 * 38,
    spoken: true,
  },
  {
    id: uid(),
    text: "YES",
    mode: "letter",
    at: now() - 1000 * 60 * 52,
    spoken: false,
  },
];

const runtime: MockRuntime = {
  connection: "online",
  camera: "stopped",
  mode: "letter",
  phase: "idle",
  recognizing: false,
  cameras: [
    { id: "cam-0", label: "Integrated Webcam (720p)" },
    { id: "cam-1", label: "USB Camera — Logitech C920" },
  ],
  buffer: emptyBuffer(),
  history: [...STARTER_HISTORY],
  prediction: null,
  sequenceProgress: 0,
  sessionSeconds: 0,
  handDetected: false,
  speaking: false,
  modelsLoaded: { letter: true, word: true },
};

// ---------------------------------------------------------------------------
// Sample-data generators (clearly labelled, not "real" results)
// ---------------------------------------------------------------------------

const SAMPLE_LETTERS = "HELLOWORLD".split("");
let sampleLetterCursor = 0;

function nextSampleLetter(): string {
  const l = SAMPLE_LETTERS[sampleLetterCursor % SAMPLE_LETTERS.length];
  sampleLetterCursor += 1;
  return l;
}

function nextSampleWord(): string {
  return WORD_MODE_VOCABULARY[
    Math.floor(Math.random() * WORD_MODE_VOCABULARY.length)
  ];
}

function jitter(base: number, delta: number): number {
  const v = base + (Math.random() * 2 - 1) * delta;
  return Math.max(0, Math.min(1, v));
}

// ---------------------------------------------------------------------------
// Status shaping
// ---------------------------------------------------------------------------

function toAppStatus(): AppStatus {
  return {
    connection: runtime.connection,
    camera: runtime.camera,
    mode: runtime.mode,
    phase: runtime.phase,
    recognizing: runtime.recognizing,
    modelsLoaded: { ...runtime.modelsLoaded },
    cameras: [...runtime.cameras],
    currentPrediction: runtime.prediction
      ? { ...runtime.prediction }
      : null,
    buffer: { ...runtime.buffer, tokens: [...runtime.buffer.tokens] },
    sequenceProgress: runtime.sequenceProgress,
    sessionSeconds: runtime.sessionSeconds,
    handDetected: runtime.handDetected,
  };
}

function pushToken(value: string, kind: "letter" | "word" | "space") {
  runtime.buffer = {
    text:
      runtime.buffer.text +
      (kind === "space" ? " " : kind === "word" ? value : value),
    tokens: [...runtime.buffer.tokens, { value, kind }],
    updatedAt: now(),
  };
}

// ---------------------------------------------------------------------------
// Live simulation loop (only while recognizing)
// ---------------------------------------------------------------------------

let statusListeners = new Set<(s: AppStatus) => void>();
let predictionListeners = new Set<(p: Prediction | null) => void>();
let simulationTimer: ReturnType<typeof setInterval> | null = null;
let sessionTimer: ReturnType<typeof setInterval> | null = null;

function emit() {
  const status = toAppStatus();
  statusListeners.forEach((h) => {
    try {
      h(status);
    } catch {
      /* listener errors are ignored */
    }
  });
  predictionListeners.forEach((h) => {
    try {
      h(runtime.prediction);
    } catch {
      /* ignore */
    }
  });
}

function startSimulation() {
  if (simulationTimer) return;
  // Hand appears shortly after recognition starts.
  runtime.handDetected = true;
  let ticksSinceLastCommit = 0;
  let wordFrames = 0;
  const WORD_FRAMES_TARGET = 60; // mirrors the LSTM 60-frame window

  simulationTimer = setInterval(() => {
    if (!runtime.recognizing) return;

    if (runtime.mode === "letter") {
      // Stabilize a letter over a few ticks, then commit it.
      runtime.phase = "collecting";
      ticksSinceLastCommit += 1;
      const label = nextSampleLetter();
      runtime.prediction = {
        label,
        confidence: jitter(0.92, 0.05),
        mode: "letter",
        at: now(),
        stability: Math.min(1, 0.35 + ticksSinceLastCommit * 0.22),
        alternatives: [
          { label: LETTER_ALPHABET[Math.floor(Math.random() * 26)], confidence: 0.04 },
        ],
      };
      if (ticksSinceLastCommit >= 4) {
        pushToken(label, "letter");
        ticksSinceLastCommit = 0;
      }
    } else {
      // Word mode: accumulate 60 frames then emit a word.
      runtime.phase = wordFrames < WORD_FRAMES_TARGET ? "collecting" : "recognizing";
      wordFrames += 1;
      runtime.sequenceProgress = Math.min(1, wordFrames / WORD_FRAMES_TARGET);
      runtime.prediction = {
        label: "—",
        confidence: 0,
        mode: "word",
        at: now(),
      };
      if (wordFrames >= WORD_FRAMES_TARGET) {
        const word = nextSampleWord();
        runtime.prediction = {
          label: word,
          confidence: jitter(0.88, 0.06),
          mode: "word",
          at: now(),
        };
        pushToken(word, "word");
        wordFrames = 0;
        runtime.sequenceProgress = 0;
      }
    }
    emit();
  }, 700);

  sessionTimer = setInterval(() => {
    if (runtime.recognizing) {
      runtime.sessionSeconds += 1;
      emit();
    }
  }, 1000);
}

function stopSimulation() {
  if (simulationTimer) {
    clearInterval(simulationTimer);
    simulationTimer = null;
  }
  if (sessionTimer) {
    clearInterval(sessionTimer);
    sessionTimer = null;
  }
  runtime.handDetected = false;
  runtime.prediction = null;
  runtime.sequenceProgress = 0;
}

// ---------------------------------------------------------------------------
// Mock adapter
// ---------------------------------------------------------------------------

export class MockSignVoiceApi implements SignVoiceApi {
  readonly adapterId = MOCK_ADAPTER_ID;
  readonly isMock = true;

  async getStatus(): Promise<AppStatus> {
    await sleep(MOCK_DELAY);
    return toAppStatus();
  }

  async startCamera(cameraId?: string | null): Promise<CameraStatus> {
    await sleep(MOCK_DELAY + 260);
    const id = cameraId ?? runtime.cameras[0]?.id ?? null;
    if (!id) {
      runtime.camera = "unavailable";
      emit();
      return runtime.camera;
    }
    runtime.camera = "running";
    emit();
    return runtime.camera;
  }

  async stopCamera(): Promise<CameraStatus> {
    await sleep(MOCK_DELAY);
    if (runtime.recognizing) await this.stopRecognition();
    runtime.camera = "stopped";
    emit();
    return runtime.camera;
  }

  async startRecognition(mode: RecognitionMode): Promise<AppStatus> {
    await sleep(MOCK_DELAY);
    runtime.mode = mode;
    if (runtime.camera !== "running") {
      runtime.camera = "running"; // mock auto-starts camera for preview convenience
    }
    runtime.recognizing = true;
    runtime.sessionSeconds = 0;
    runtime.phase = "warming";
    emit();
    setTimeout(() => {
      runtime.phase = runtime.recognizing ? "waiting" : "idle";
      emit();
      startSimulation();
    }, 500);
    return toAppStatus();
  }

  async stopRecognition(): Promise<AppStatus> {
    await sleep(MOCK_DELAY);
    runtime.recognizing = false;
    runtime.phase = "idle";
    stopSimulation();
    // Commit final buffer to history if there is text.
    if (runtime.buffer.text.trim().length > 0) {
      runtime.history.unshift({
        id: uid(),
        text: runtime.buffer.text.trim(),
        mode: runtime.mode,
        at: now(),
        spoken: false,
      });
      runtime.history = runtime.history.slice(0, 50);
    }
    emit();
    return toAppStatus();
  }

  async switchMode(mode: RecognitionMode): Promise<AppStatus> {
    await sleep(MOCK_DELAY);
    // The two models MUST NOT run simultaneously — stop first.
    if (runtime.recognizing) {
      await this.stopRecognition();
    }
    runtime.mode = mode;
    emit();
    return toAppStatus();
  }

  async getCurrentPrediction(): Promise<Prediction | null> {
    await sleep(MOCK_DELAY);
    return runtime.prediction ? { ...runtime.prediction } : null;
  }

  async speakText(text: string, _options?: { recordHistory?: boolean }): Promise<{ ok: boolean; error?: string }> {
    await sleep(MOCK_DELAY);
    if (!text.trim()) return { ok: false, error: "Nothing to speak." };
    runtime.speaking = true;
    runtime.phase = "speaking";
    emit();
    // Mock speech duration proportional to text length (clamped).
    const duration = Math.min(4000, 350 + text.length * 55);
    await sleep(duration);
    runtime.speaking = false;
    runtime.phase = runtime.recognizing ? "waiting" : "idle";
    // mark history items matching this text as spoken
    for (const h of runtime.history) {
      if (h.text === text.trim()) h.spoken = true;
    }
    emit();
    return { ok: true };
  }

  async clearBuffer(): Promise<TextBuffer> {
    await sleep(80);
    runtime.buffer = emptyBuffer();
    emit();
    return runtime.buffer;
  }

  async deleteLastCharacter(): Promise<TextBuffer> {
    await sleep(60);
    if (runtime.buffer.tokens.length === 0) return runtime.buffer;
    const tokens = runtime.buffer.tokens.slice(0, -1);
    runtime.buffer = {
      text: tokens
        .map((t) => (t.kind === "space" ? " " : t.value))
        .join(""),
      tokens,
      updatedAt: now(),
    };
    emit();
    return runtime.buffer;
  }

  async insertSpace(): Promise<TextBuffer> {
    await sleep(60);
    pushToken(" ", "space");
    emit();
    return runtime.buffer;
  }

  async getHistory(): Promise<HistoryItem[]> {
    await sleep(MOCK_DELAY);
    return [...runtime.history];
  }

  async clearHistory(): Promise<{ ok: boolean }> {
    await sleep(MOCK_DELAY);
    runtime.history = [];
    emit();
    return { ok: true };
  }

  onStatus(handler: (status: AppStatus) => void): () => void {
    statusListeners.add(handler);
    // immediate snapshot
    handler(toAppStatus());
    return () => statusListeners.delete(handler);
  }

  onPrediction(handler: (p: Prediction | null) => void): () => void {
    predictionListeners.add(handler);
    handler(runtime.prediction);
    return () => predictionListeners.delete(handler);
  }
}

// Exported settings factory for the store + UI.
export function defaultSettings(): AppSettings {
  return makeDefaultSettings();
}
