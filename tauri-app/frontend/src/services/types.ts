/**
 * SignVoice — Frontend API Types & Integration Contract
 * ============================================================
 *
 * These types describe the *expected* future local Python service that
 * wraps the existing offline ML system (Random Forest letter model +
 * LSTM word model + MediaPipe landmarks + offline TTS).
 *
 * The frontend talks to the backend ONLY through `SignVoiceApi`.
 * Today the concrete implementation is `MockSignVoiceApi` (see
 * ./mockAdapter.ts). When the real Python service is ready, ship a
 * new `HttpSignVoiceApi` that implements the same interface and swap
 * the single export in `./index.ts`. No screen or component should
 * import the mock adapter directly.
 *
 * NOTE: This file is an INTEGRATION POINT, not a visual file.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Active recognition mode. The two models MUST NOT run simultaneously. */
export type RecognitionMode = "letter" | "word";

/** Camera lifecycle state as reported by the backend. */
export type CameraStatus =
  | "unknown"
  | "stopping"
  | "stopped"
  | "starting"
  | "running"
  | "unavailable"
  | "denied"
  | "error";

/** Connection state between this frontend and the local Python service. */
export type ConnectionStatus =
  | "connecting"
  | "online"
  | "degraded"
  | "offline";

/** Lifecycle phase of the recognition pipeline. */
export type RecognitionPhase =
  | "idle"
  | "warming"
  | "waiting" // waiting for a hand / for sequence start
  | "collecting" // accumulating frames (word mode) or stabilizing (letter mode)
  | "recognizing"
  | "speaking"
  | "error";

// ---------------------------------------------------------------------------
// Domain models
// ---------------------------------------------------------------------------

/** A single stable prediction produced by the active model. */
export interface Prediction {
  /** What the model recognized — an ASL letter (A–Z) or a trained word. */
  label: string;
  /** 0..1 confidence reported by the backend. */
  confidence: number;
  /** Mode that produced this prediction. */
  mode: RecognitionMode;
  /** Epoch milliseconds when produced. */
  at: number;
  /** Stability 0..1 — how settled the prediction is (letter mode only). */
  stability?: number;
  /** Optional list of runner-up labels with confidence. */
  alternatives?: { label: string; confidence: number }[];
}

/** A confirmed letter added to the text buffer (not a frame-by-frame guess). */
export interface LetterCommit {
  sequence: number;
  label: string;
  at: number;
}

/** The current text buffer assembled from recognized letters/words. */
export interface TextBuffer {
  /** The composed string shown to the user. */
  text: string;
  /** Individual tokens (letters or words) for structured display. */
  tokens: { value: string; kind: "letter" | "word" | "space" }[];
  /** Epoch ms of last mutation. */
  updatedAt: number;
}

/** A previously recognized item kept in history. */
export interface HistoryItem {
  id: string;
  /** Final text that was recognized/spoken. */
  text: string;
  mode: RecognitionMode;
  /** Epoch ms. */
  at: number;
  /** Whether it has been spoken. */
  spoken: boolean;
}

/** Offline text-to-speech settings. */
export interface SpeechSettings {
  enabled: boolean;
  rate: number; // 0.5..2.0
  volume: number; // 0..1
  voice: string; // voice id
}

/** Persisted application settings. */
export interface AppSettings {
  defaultMode: RecognitionMode;
  cameraId: string | null;
  mirrorPreview: boolean;
  showLandmarksOverlay: boolean;
  highContrast: boolean;
  letterBeepEnabled: boolean;
  speech: SpeechSettings;
}

/** Top-level status snapshot returned by getStatus(). */
export interface AppStatus {
  connection: ConnectionStatus;
  camera: CameraStatus;
  mode: RecognitionMode;
  phase: RecognitionPhase;
  /** Whether recognition is actively running (camera + model). */
  recognizing: boolean;
  /** Model load state. */
  modelsLoaded: {
    letter: boolean;
    word: boolean;
  };
  /** Available webcam device ids reported by the backend. */
  cameras: { id: string; label: string }[];
  /** Current prediction (may be null while waiting). */
  currentPrediction: Prediction | null;
  buffer: TextBuffer;
  /** Word-mode sequence collection progress 0..1. */
  sequenceProgress?: number;
  /** Seconds the current session has been recognizing. */
  sessionSeconds?: number;
  /** Whether a hand is currently detected in frame. */
  handDetected?: boolean;
  /** Local MJPEG endpoint supplied by the Python service. */
  cameraStreamUrl?: string;
  /** Last backend diagnostic, when available. */
  error?: string | null;
  /** Latest accepted letter event; sequence increments once per buffer commit. */
  letterCommit?: LetterCommit | null;
}

// ---------------------------------------------------------------------------
// Operation contract
// ---------------------------------------------------------------------------

/**
 * The single integration boundary the UI depends on.
 * Any concrete adapter (mock now, HTTP later) must implement this.
 */
export interface SignVoiceApi {
  /** Human-readable id of the active adapter, e.g. "mock" | "http". */
  readonly adapterId: string;
  /** True while the adapter is a preview-only mock (no real ML). */
  readonly isMock: boolean;

  getStatus(): Promise<AppStatus>;
  startCamera(cameraId?: string | null): Promise<CameraStatus>;
  stopCamera(): Promise<CameraStatus>;
  startRecognition(mode: RecognitionMode): Promise<AppStatus>;
  stopRecognition(): Promise<AppStatus>;
  switchMode(mode: RecognitionMode): Promise<AppStatus>;
  getCurrentPrediction(): Promise<Prediction | null>;
  /** Speak `text` using offline TTS. Returns once speech completes. */
  speakText(text: string, options?: { recordHistory?: boolean }): Promise<{ ok: boolean; error?: string }>;
  clearBuffer(): Promise<TextBuffer>;
  deleteLastCharacter(): Promise<TextBuffer>;
  insertSpace(): Promise<TextBuffer>;
  getHistory(): Promise<HistoryItem[]>;
  clearHistory(): Promise<{ ok: boolean }>;
  /** Optional: subscribe to live status updates if the backend supports push. */
  onStatus?(handler: (status: AppStatus) => void): () => void;
  /** Optional: subscribe to predictions only. */
  onPrediction?(handler: (p: Prediction | null) => void): () => void;
}

// ---------------------------------------------------------------------------
// Trained vocabulary (Word Mode) — surfaced for UI hints.
// This mirrors the real LSTM model's trained word set. It is reference
// data, NOT fake prediction results.
// ---------------------------------------------------------------------------

export const WORD_MODE_VOCABULARY = ["help", "no", "nothing", "sorry", "yes"] as const;
export type WordModeWord = (typeof WORD_MODE_VOCABULARY)[number];

export const LETTER_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
