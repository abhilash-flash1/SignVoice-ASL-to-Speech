"""Local SignVoice HTTP/MJPEG service for the Tauri desktop application.

This service reuses the existing trained RF/LSTM files. It deliberately does
not import live_spelling.py because that script opens its own OpenCV window at
import time. Models and webcam are initialized only when the user starts.
"""
from __future__ import annotations

import json
import os
import threading
import time
import sys
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[1]))
HOST, PORT = "127.0.0.1", int(os.environ.get("SIGNVOICE_PORT", "8765"))
MODEL_RF = ROOT / "models" / "rf_model_normalized.pkl"
MODEL_LSTM = ROOT / "models" / "word_model_v2.h5"
MODEL_TASK = ROOT / "scripts" / "hand_landmarker.task"
LABELS = ROOT / "data" / "words" / "class_names_v2.npy"
VOCAB = ("help", "no", "nothing", "sorry", "yes")
ALPHABET = tuple("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
STABLE_FRAMES, MIN_CONFIDENCE = 15, 0.75
WORD_CONFIDENCE, WORD_WINDOW, WORD_FEATURES = 0.85, 60, 126
PREDICT_EVERY = 3
SPACE_GESTURE_HOLD_SECONDS = 0.5

lock = threading.RLock()
stop_event = threading.Event()
worker: threading.Thread | None = None
engine: "RecognitionEngine | None" = None
engine_init_lock = threading.Lock()
state: dict[str, Any] = {
    "camera": "stopped", "mode": "letter", "phase": "idle",
    "recognizing": False, "modelsLoaded": {"letter": False, "word": False},
    "prediction": None, "handDetected": False, "sequenceProgress": 0.0,
    "sessionSeconds": 0,
    "buffers": {
        "letter": {"text": "", "tokens": []},
        "word": {"text": "", "tokens": []},
    },
    "history": [],
    "letterCommitSequence": 0, "lastCommittedLetter": None, "letterCommitAt": None,
    "error": None, "updatedAt": time.time(),
}


def _touch() -> None:
    state["updatedAt"] = time.time()


class RecognitionEngine:
    def __init__(self) -> None:
        import cv2
        import importlib.resources
        import importlib.util

        # MediaPipe imports mediapipe.tasks.python from its top-level package
        # initializer. In a frozen PyInstaller build, importlib.resources cannot
        # resolve the native-only mediapipe.tasks.c package from PYZ, so point
        # that package name at the DLL directory bundled on disk.
        if getattr(sys, "frozen", False):
            original_files = importlib.resources.files
            native_resources = ROOT / "mediapipe" / "tasks" / "c"
            package_init = native_resources / "__init__.py"
            package_spec = importlib.util.spec_from_file_location(
                "mediapipe.tasks.c", package_init,
                submodule_search_locations=[str(native_resources)],
            )
            if package_spec is not None and package_spec.loader is not None:
                native_package = importlib.util.module_from_spec(package_spec)
                sys.modules[package_spec.name] = native_package
                package_spec.loader.exec_module(native_package)

            def bundled_mediapipe_files(package):
                if package == "mediapipe.tasks.c" or getattr(package, "__name__", None) == "mediapipe.tasks.c":
                    return native_resources
                return original_files(package)

            importlib.resources.files = bundled_mediapipe_files

        import mediapipe as mp
        import numpy as np
        import pyttsx3
        from mediapipe.tasks.python import BaseOptions
        from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions, RunningMode

        self.cv2, self.mp, self.np = cv2, mp, np
        self.clf = None
        self.lstm = None
        self.labels = None
        self.model_lock = threading.Lock()
        options = HandLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(MODEL_TASK)),
            running_mode=RunningMode.VIDEO, num_hands=2,
            min_hand_detection_confidence=0.4, min_tracking_confidence=0.4,
        )
        self.detector = HandLandmarker.create_from_options(options)
        self.pyttsx3 = pyttsx3
        self.cap = None
        self.frame = None
        self.jpeg = None
        self.mode = "letter"
        self.prev_row = None
        self.prev_label = ""
        self.stable = 0
        self.last_committed = ""
        self.rows: list[Any] = []
        self.word_frames = 0
        self.last_word = ""
        self.started_at = 0.0
        self.last_tts = 0.0
        self.space_gesture_started_at: float | None = None
        self.space_gesture_fired = False

    def load_mode(self, mode: str) -> None:
        with self.model_lock:
            if mode == "letter" and self.clf is None:
                import joblib
                self.clf = joblib.load(MODEL_RF)
                with lock:
                    state["modelsLoaded"]["letter"] = True
            elif mode == "word" and self.lstm is None:
                from tensorflow.keras.models import load_model
                self.lstm = load_model(MODEL_LSTM)
                self.labels = self.np.load(LABELS, allow_pickle=True)
                with lock:
                    state["modelsLoaded"]["word"] = True

    def open_camera(self, camera_id: int = 0) -> None:
        cap = self.cv2.VideoCapture(camera_id, self.cv2.CAP_DSHOW)
        if not cap.isOpened():
            cap.release()
            raise RuntimeError("Could not open the selected webcam. Check that it is connected and not in use by another app.")
        cap.set(self.cv2.CAP_PROP_FRAME_WIDTH, 960)
        cap.set(self.cv2.CAP_PROP_FRAME_HEIGHT, 720)
        self.cap = cap

    def close(self) -> None:
        if self.cap is not None:
            self.cap.release()
            self.cap = None
        try:
            self.detector.close()
        except Exception:
            pass

    def speak(self, text: str) -> None:
        if not text.strip():
            return
        def run() -> None:
            try:
                voice = self.pyttsx3.init()
                voice.setProperty("rate", 115)
                voice.setProperty("volume", 1.0)
                voice.say(text)
                voice.runAndWait()
                voice.stop()
                with lock:
                    if state["phase"] == "speaking":
                        state["phase"] = "collecting" if state["recognizing"] and state["handDetected"] else ("waiting" if state["recognizing"] else "idle")
                    _touch()
            except Exception as exc:
                with lock:
                    state["error"] = f"Offline speech failed: {exc}"
                    _touch()
        threading.Thread(target=run, daemon=True).start()

    def vector(self, hands: list[Any]):
        np = self.np
        row = np.zeros(WORD_FEATURES, dtype=np.float32)
        for i, hand in enumerate(hands[:2]):
            for j, lm in enumerate(hand):
                offset = i * 63 + j * 3
                row[offset:offset + 3] = (lm.x, lm.y, lm.z)
        # Keep the legacy RF/LSTM preprocessing convention exactly: wrist
        # centering the first hand, then scaling the full 126-value vector.
        wx, wy, wz = row[:3].copy()
        for j in range(21):
            idx = j * 3
            row[idx:idx + 3] -= (wx, wy, wz)
        maximum = float(np.max(np.abs(row)))
        if maximum > 0:
            row /= maximum
        return row

    def process(self, frame: Any) -> None:
        cv2, mp = self.cv2, self.mp
        frame = cv2.flip(frame, 1)
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        result = self.detector.detect_for_video(image, int(time.time() * 1000))
        hands = result.hand_landmarks or []
        with lock:
            state["handDetected"] = bool(hands)
            state["sequenceProgress"] = min(1.0, len(self.rows) / WORD_WINDOW) if self.mode == "word" else 0.0
            if not state["recognizing"]:
                self.space_gesture_started_at = None
                self.space_gesture_fired = False
                state["phase"] = "idle"
            elif not hands:
                self.space_gesture_started_at = None
                self.space_gesture_fired = False
                state["phase"] = "waiting"
                state["prediction"] = None
                self.prev_row = None
                self.stable = 0
                self.last_committed = ""
                self.rows.clear()
                self.last_word = ""
            else:
                both_fists = self.mode == "letter" and len(hands) >= 2 and all(
                    is_fist(hand) for hand in hands[:2]
                )
                if both_fists:
                    self.prev_row = None
                    self.prev_label = ""
                    self.stable = 0
                    self.last_committed = ""
                    if self.space_gesture_started_at is None:
                        self.space_gesture_started_at = time.monotonic()
                    elif (
                        not self.space_gesture_fired
                        and time.monotonic() - self.space_gesture_started_at >= SPACE_GESTURE_HOLD_SECONDS
                    ):
                        add_space()
                        self.space_gesture_fired = True
                    state["phase"] = "collecting"
                else:
                    self.space_gesture_started_at = None
                    self.space_gesture_fired = False
                    row = self.vector(hands)
                    if self.mode == "letter":
                        self._letter(row)
                    else:
                        self._word(row)
            if state["recognizing"]:
                state["sessionSeconds"] = int(time.monotonic() - self.started_at)
            _touch()
        for hand in hands[:2]:
            pts = [(int(lm.x * frame.shape[1]), int(lm.y * frame.shape[0])) for lm in hand]
            for a, b in ((0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(0,9),(9,10),(10,11),(11,12),(0,13),(13,14),(14,15),(15,16),(0,17),(17,18),(18,19),(19,20),(5,9),(9,13),(13,17)):
                cv2.line(frame, pts[a], pts[b], (62, 226, 210), 2)
            for point in pts:
                cv2.circle(frame, point, 4, (62, 226, 210), -1)
        ok, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 78])
        if ok:
            with lock:
                self.frame, self.jpeg = frame, encoded.tobytes()

    def _letter(self, row: Any) -> None:
        if self.clf is None:
            raise RuntimeError("Letter model is not loaded.")
        probs = self.clf.predict_proba([row])[0]
        order = self.np.argsort(probs)[::-1]
        label = str(self.clf.classes_[int(order[0])])
        confidence = float(probs[int(order[0])])
        motion = float(self.np.mean(self.np.abs(row - self.prev_row))) if self.prev_row is not None else 0.0
        if label == self.prev_label and confidence >= MIN_CONFIDENCE and motion <= 0.025:
            self.stable += 1
        elif label != self.prev_label or motion > 0.025:
            self.stable = 0
            if label != self.prev_label:
                self.last_committed = ""
        self.prev_row = row.copy()
        self.prev_label = label
        alternatives = [{"label": str(self.clf.classes_[int(i)]), "confidence": float(probs[int(i)])} for i in order[1:3]]
        state["phase"] = "collecting"
        state["prediction"] = {"label": label, "confidence": confidence, "mode": "letter", "at": int(time.time()*1000), "stability": min(1.0, self.stable / STABLE_FRAMES), "alternatives": alternatives}
        if self.stable >= STABLE_FRAMES and label != self.last_committed:
            self._append(label, "letter")
            self.last_committed = label
            self.stable = 0
            state["letterCommitSequence"] += 1
            state["lastCommittedLetter"] = label
            state["letterCommitAt"] = int(time.time() * 1000)

    def _word(self, row: Any) -> None:
        if self.lstm is None or self.labels is None:
            raise RuntimeError("Word model is not loaded.")
        self.rows.append(row.copy())
        self.rows = self.rows[-WORD_WINDOW:]
        self.word_frames += 1
        state["phase"] = "collecting" if len(self.rows) < WORD_WINDOW else "recognizing"
        state["sequenceProgress"] = len(self.rows) / WORD_WINDOW
        if len(self.rows) < WORD_WINDOW or self.word_frames % PREDICT_EVERY:
            return
        window = self.np.zeros((WORD_WINDOW, WORD_FEATURES), dtype=self.np.float32)
        window[-len(self.rows):] = self.np.asarray(self.rows, dtype=self.np.float32)
        probs = self.lstm.predict(window.reshape(1, WORD_WINDOW, WORD_FEATURES), verbose=0)[0]
        idx = int(self.np.argmax(probs))
        label, confidence = str(self.labels[idx]), float(probs[idx])
        if confidence <= WORD_CONFIDENCE:
            state["prediction"] = {"label": "—", "confidence": confidence, "mode": "word", "at": int(time.time()*1000)}
            self.last_word = ""
            return
        state["prediction"] = {"label": label, "confidence": confidence, "mode": "word", "at": int(time.time()*1000)}
        if label != self.last_word:
            self._append(label, "word")
            self.last_word = label
            self.speak(label)

    def _append(self, value: str, kind: str) -> None:
        mode = "letter" if kind == "letter" else "word"
        buffer = state["buffers"][mode]
        if kind == "word" and buffer["tokens"]:
            buffer["tokens"].append({"value": " ", "kind": "space"})
            buffer["text"] += " "
        buffer["tokens"].append({"value": value, "kind": kind})
        buffer["text"] += value
        state["phase"] = "recognizing"
        if kind == "word":
            state["history"].insert(0, {"id": uuid.uuid4().hex, "text": value, "mode": self.mode, "at": int(time.time()*1000), "spoken": True})
            del state["history"][50:]


def status_payload() -> dict[str, Any]:
    with lock:
        s = dict(state)
        s["history"] = [dict(x) for x in state["history"]]
        s["modelsLoaded"] = dict(state["modelsLoaded"])
        active_buffer = state["buffers"][s["mode"]]
        buffer = {
            "text": active_buffer["text"],
            "tokens": [dict(x) for x in active_buffer["tokens"]],
            "updatedAt": int(s["updatedAt"] * 1000),
        }
        return {
            "connection": "online", "camera": s["camera"], "mode": s["mode"],
            "phase": s["phase"], "recognizing": s["recognizing"],
            "modelsLoaded": s["modelsLoaded"], "cameras": [{"id":"0","label":"Default webcam"}],
            "currentPrediction": s["prediction"],
            "buffer": buffer,
            "sequenceProgress": s["sequenceProgress"], "sessionSeconds": s["sessionSeconds"],
            "handDetected": s["handDetected"], "cameraStreamUrl": f"http://127.0.0.1:{PORT}/video",
            "letterCommit": ({"sequence":s["letterCommitSequence"], "label":s["lastCommittedLetter"], "at":s["letterCommitAt"]} if s["letterCommitSequence"] else None),
            "error": s["error"],
        }


def ensure_engine(load_models: bool = False) -> RecognitionEngine:
    global engine
    with lock:
        if engine is None:
            engine = RecognitionEngine()
            state["modelsLoaded"] = {"letter": True, "word": True}
        if load_models:
            return engine
        return engine


def camera_start(camera_id: int = 0) -> None:
    global engine
    global worker
    with engine_init_lock:
        if engine is None:
            # Initialize camera/landmarker only; load the selected classifier
            # later so Letter Mode does not pay TensorFlow's memory cost.
            engine = RecognitionEngine()
        if engine.cap is None:
            engine.open_camera(camera_id)
        with lock:
            state["camera"] = "running"
            state["error"] = None
            _touch()
        if worker is None or not worker.is_alive():
            stop_event.clear()
            worker = threading.Thread(target=capture_loop, name="signvoice-camera", daemon=True)
            worker.start()


def camera_stop() -> None:
    global engine
    stop_event.set()
    if worker and worker.is_alive():
        worker.join(timeout=2)
    if engine and engine.cap is not None:
        engine.cap.release()
        engine.cap = None
    with lock:
        state.update(camera="stopped", recognizing=False, phase="idle", handDetected=False, prediction=None)
        _touch()


def capture_loop() -> None:
    while not stop_event.is_set():
        with lock:
            active_engine = engine
            active = bool(state["recognizing"])
        if active_engine is None or active_engine.cap is None:
            time.sleep(0.05)
            continue
        ok, frame = active_engine.cap.read()
        if not ok:
            with lock:
                state["error"] = "Webcam frame read failed. Stop and restart the camera."
                state["camera"] = "error"
                state["recognizing"] = False
                state["phase"] = "error"
                _touch()
            time.sleep(0.1)
            continue
        if active:
            try:
                active_engine.process(frame)
            except Exception as exc:
                with lock:
                    state["error"] = f"Recognition error: {exc}"
                    state["recognizing"] = False
                    state["phase"] = "error"
                    _touch()
        else:
            ok, encoded = active_engine.cv2.imencode(".jpg", active_engine.cv2.flip(frame, 1), [active_engine.cv2.IMWRITE_JPEG_QUALITY, 78])
            if ok:
                with lock:
                    active_engine.jpeg = encoded.tobytes()
        time.sleep(0.01)


def add_space() -> None:
    with lock:
        if state["mode"] != "letter":
            return
        buffer = state["buffers"]["letter"]
        if not buffer["tokens"] or buffer["tokens"][-1]["kind"] == "space":
            return
        buffer["tokens"].append({"value": " ", "kind": "space"})
        buffer["text"] += " "
        _touch()


def is_fist(hand: list[Any]) -> bool:
    """Detect the two-fist letter-mode space gesture from hand landmarks."""
    if len(hand) < 21:
        return False
    wrist = hand[0]
    curled = 0
    for tip_index in (8, 12, 16, 20):
        tip = hand[tip_index]
        distance = ((tip.x - wrist.x) ** 2 + (tip.y - wrist.y) ** 2) ** 0.5
        if distance < 0.12:
            curled += 1
    return curled >= 3


def do_action(path: str, payload: dict[str, Any]) -> tuple[int, Any]:
    global engine
    try:
        if path == "/camera/start":
            camera_start(int(payload.get("cameraId") or 0))
        elif path == "/camera/stop":
            camera_stop()
        elif path == "/recognition/start":
            mode = payload.get("mode", "letter")
            if mode not in ("letter", "word"):
                return 400, {"error":"Unsupported recognition mode."}
            with lock:
                state.update(mode=mode, recognizing=False, phase="warming", sessionSeconds=0, error=None)
                _touch()
            camera_start(int(payload.get("cameraId") or 0))
            engine.load_mode(mode)
            with lock:
                state.update(recognizing=True, phase="waiting")
                engine.mode = mode
                engine.rows.clear(); engine.word_frames = 0; engine.prev_row = None
                engine.prev_label = ""; engine.last_committed = ""; engine.stable = 0; engine.last_word = ""
                engine.space_gesture_started_at = None; engine.space_gesture_fired = False
                engine.started_at = time.monotonic()
                _touch()
        elif path == "/recognition/stop":
            with lock:
                state.update(recognizing=False, phase="idle", prediction=None, sequenceProgress=0.0)
                _touch()
        elif path == "/mode":
            mode = payload.get("mode")
            if mode not in ("letter", "word"):
                return 400, {"error":"Unsupported recognition mode."}
            with lock:
                state.update(mode=mode, recognizing=False, phase="idle", prediction=None, sequenceProgress=0.0)
                if engine:
                    engine.mode = mode; engine.rows.clear(); engine.prev_row = None; engine.last_word = ""
                    engine.space_gesture_started_at = None; engine.space_gesture_fired = False
                _touch()
        elif path == "/buffer/clear":
            with lock:
                state["buffers"][state["mode"]] = {"text": "", "tokens": []}
                _touch()
        elif path == "/buffer/delete":
            with lock:
                buffer = state["buffers"][state["mode"]]
                tokens = buffer["tokens"]
                if tokens:
                    if state["mode"] == "word" and tokens[-1]["kind"] == "word":
                        tokens.pop()
                        if tokens and tokens[-1]["kind"] == "space":
                            tokens.pop()
                    else:
                        tokens.pop()
                    buffer["text"] = "".join(" " if token["kind"] == "space" else token["value"] for token in tokens)
                _touch()
        elif path == "/buffer/space":
            add_space()
        elif path == "/speak":
            text = str(payload.get("text", "")).strip()
            if not text: return 400, {"ok":False,"error":"Nothing to speak."}
            record_history = payload.get("recordHistory", True) is not False
            if engine is None: ensure_engine()
            engine.speak(text)
            with lock:
                if record_history:
                    state["history"].insert(0, {"id": uuid.uuid4().hex, "text": text, "mode": state["mode"], "at": int(time.time()*1000), "spoken": True})
                    del state["history"][50:]
                state["phase"] = "speaking"
                _touch()
        elif path == "/history/clear":
            with lock: state["history"] = []; _touch()
        else:
            return 404, {"error":"Unknown endpoint."}
        return 200, status_payload()
    except Exception as exc:
        with lock:
            state["error"] = str(exc)
            state["camera"] = "error" if path.startswith("/camera") or path.startswith("/recognition") else state["camera"]
            state["phase"] = "error" if path.startswith("/recognition") else state["phase"]
            _touch()
        return 503, {"error":str(exc), **status_payload()}


class Handler(BaseHTTPRequestHandler):
    server_version = "SignVoiceLocal/1"
    def log_message(self, fmt: str, *args: Any) -> None:
        if urlparse(self.path).path in ("/status", "/health"):
            return
        print("[SignVoice service] " + fmt % args, flush=True)
    def _cors(self) -> None:
        origin = self.headers.get("Origin", "")
        allowed = {"http://localhost:8443", "http://127.0.0.1:8443", "tauri://localhost", "http://tauri.localhost"}
        if origin in allowed:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
    def do_OPTIONS(self) -> None:
        self.send_response(204); self._cors(); self.end_headers()
    def _json(self, code: int, payload: Any) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code); self._cors(); self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data))); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(data)
    def do_GET(self) -> None:
        route = urlparse(self.path).path
        if route in ("/health", "/status"):
            self._json(200, {"ok":True, "status":status_payload()}); return
        if route == "/history":
            with lock: history = list(state["history"])
            self._json(200, {"items":history}); return
        if route == "/video":
            self.send_response(200); self._cors(); self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate"); self.end_headers()
            try:
                while True:
                    with lock: data = engine.jpeg if engine else None
                    if data:
                        self.wfile.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(data)).encode() + b"\r\n\r\n" + data + b"\r\n")
                        self.wfile.flush()
                    time.sleep(0.06)
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            return
        self._json(404, {"error":"Not found"})
    def do_POST(self) -> None:
        route = urlparse(self.path).path
        try:
            length = min(int(self.headers.get("Content-Length", "0")), 1024 * 1024)
            payload = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            self._json(400, {"error":"Invalid JSON request."}); return
        code, response = do_action(route, payload)
        self._json(code, response)


if __name__ == "__main__":
    if not all(p.exists() for p in (MODEL_RF, MODEL_LSTM, MODEL_TASK, LABELS)):
        raise SystemExit("SignVoice model assets are missing; check the project models/data/scripts folders.")
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    print(f"SignVoice local service listening at http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever(poll_interval=0.4)
    except KeyboardInterrupt:
        pass
    finally:
        camera_stop()
        server.server_close()
