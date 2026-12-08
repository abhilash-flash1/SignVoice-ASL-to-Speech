import type {
  AppStatus,
  CameraStatus,
  HistoryItem,
  Prediction,
  RecognitionMode,
  SignVoiceApi,
  TextBuffer,
} from "./types";

const SERVICE = "http://127.0.0.1:8765";
const OFFLINE_STATUS: AppStatus = {
  connection: "offline",
  camera: "stopped",
  mode: "letter",
  phase: "idle",
  recognizing: false,
  modelsLoaded: { letter: false, word: false },
  cameras: [],
  currentPrediction: null,
  buffer: { text: "", tokens: [], updatedAt: Date.now() },
  sequenceProgress: 0,
  sessionSeconds: 0,
  handDetected: false,
};

export class HttpSignVoiceApi implements SignVoiceApi {
  readonly adapterId = "python-local";
  readonly isMock = false;
  private status = OFFLINE_STATUS;
  private statusListeners = new Set<(status: AppStatus) => void>();
  private predictionListeners = new Set<(prediction: Prediction | null) => void>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    void this.refreshStatus();
    this.pollTimer = setInterval(() => void this.refreshStatus(), 350);
  }

  private emit(status: AppStatus) {
    this.status = status;
    this.statusListeners.forEach((handler) => handler(status));
    this.predictionListeners.forEach((handler) => handler(status.currentPrediction));
  }

  private async get<T>(path: string): Promise<T> {
    const response = await fetch(`${SERVICE}${path}`, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? `Local service returned ${response.status}.`);
    return body as T;
  }

  private async post(path: string, payload: Record<string, unknown> = {}) {
    const response = await fetch(`${SERVICE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (body.status) this.emit(body.status as AppStatus);
    if (!response.ok) throw new Error(body.error ?? `Local service returned ${response.status}.`);
    return body as { status?: AppStatus; ok?: boolean; error?: string };
  }

  private async refreshStatus() {
    try {
      const result = await this.get<{ status: AppStatus }>("/status");
      this.emit({ ...result.status, connection: "online" });
    } catch {
      this.emit({ ...this.status, ...OFFLINE_STATUS, connection: "offline" });
    }
  }

  async getStatus(): Promise<AppStatus> {
    await this.refreshStatus();
    return this.status;
  }

  async startCamera(cameraId?: string | null): Promise<CameraStatus> {
    const safeId = cameraId && /^\d+$/.test(cameraId) ? cameraId : "0";
    const body = await this.post("/camera/start", { cameraId: safeId });
    return body.status?.camera ?? "error";
  }

  async stopCamera(): Promise<CameraStatus> {
    const body = await this.post("/camera/stop");
    return body.status?.camera ?? "stopped";
  }

  async startRecognition(mode: RecognitionMode): Promise<AppStatus> {
    const body = await this.post("/recognition/start", { mode });
    return body.status ?? this.status;
  }

  async stopRecognition(): Promise<AppStatus> {
    const body = await this.post("/recognition/stop");
    return body.status ?? this.status;
  }

  async switchMode(mode: RecognitionMode): Promise<AppStatus> {
    const body = await this.post("/mode", { mode });
    return body.status ?? this.status;
  }

  async getCurrentPrediction(): Promise<Prediction | null> {
    return (await this.get<{ status: AppStatus }>("/status")).status.currentPrediction;
  }

  async speakText(text: string, options?: { recordHistory?: boolean }): Promise<{ ok: boolean; error?: string }> {
    const result = await this.post("/speak", { text, recordHistory: options?.recordHistory ?? true });
    return { ok: result.ok ?? true, error: result.error };
  }

  async clearBuffer(): Promise<TextBuffer> {
    await this.post("/buffer/clear");
    return this.status.buffer;
  }

  async deleteLastCharacter(): Promise<TextBuffer> {
    await this.post("/buffer/delete");
    return this.status.buffer;
  }

  async insertSpace(): Promise<TextBuffer> {
    await this.post("/buffer/space");
    return this.status.buffer;
  }

  async getHistory(): Promise<HistoryItem[]> {
    return (await this.get<{ items: HistoryItem[] }>("/history")).items;
  }

  async clearHistory(): Promise<{ ok: boolean }> {
    await this.post("/history/clear");
    return { ok: true };
  }

  onStatus(handler: (status: AppStatus) => void): () => void {
    this.statusListeners.add(handler);
    handler(this.status);
    return () => this.statusListeners.delete(handler);
  }

  onPrediction(handler: (prediction: Prediction | null) => void): () => void {
    this.predictionListeners.add(handler);
    handler(this.status.currentPrediction);
    return () => this.predictionListeners.delete(handler);
  }
}
