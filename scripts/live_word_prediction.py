import time
import threading
from pathlib import Path
import cv2
import mediapipe as mp
import numpy as np
import pyttsx3
from tensorflow.keras.models import load_model
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions, RunningMode

FIXED_LEN = 60
NUM_HANDS = 2
NUM_LANDMARKS = 21
NUM_COORDS = 3
FEATS_PER_HAND = NUM_LANDMARKS * NUM_COORDS
ROW_LENGTH = NUM_HANDS * FEATS_PER_HAND
PREDICT_EVERY = 3
MOTION_THRESHOLD = 0.025

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BASE_DIR / "models" / "word_model_v2.h5"
LABELS_PATH = BASE_DIR / "data" / "words" / "class_names_v2.npy"
HAND_MODEL_PATH = BASE_DIR / "scripts" / "hand_landmarker.task"

model = load_model(MODEL_PATH)
class_names = np.load(LABELS_PATH, allow_pickle=True)

last_spoken = ""
def speak_async(word):
    def _speak():
        try:
            e = pyttsx3.init()
            e.setProperty("rate", 145)
            e.setProperty("volume", 0.65)
            voices = e.getProperty("voices")
            softest = None
            for v in voices:
                name = v.name.lower()
                if "zira" in name:
                    softest = v
                elif "david" in name and softest is None:
                    softest = v
            if softest:
                e.setProperty("voice", softest.id)
            e.say(word)
            e.runAndWait()
        except:
            pass
    threading.Thread(target=_speak, daemon=True).start()

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(HAND_MODEL_PATH)),
    running_mode=RunningMode.VIDEO,
    num_hands=NUM_HANDS,
    min_hand_detection_confidence=0.4,
    min_tracking_confidence=0.4,
)
detector = HandLandmarker.create_from_options(options)

cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("ERROR: Could not open webcam.")
    detector.close()
    exit(1)

HAND_CONNECTIONS = [
    (0,1),(1,2),(2,3),(3,4),
    (0,5),(5,6),(6,7),(7,8),
    (0,9),(9,10),(10,11),(11,12),
    (0,13),(13,14),(14,15),(15,16),
    (0,17),(17,18),(18,19),(19,20),
    (5,9),(9,13),(13,17),
]

buffer = []
frame_count = 0
predicted_word = ""
confidence = 0.0
prev_row = None

print("=== SignVoice - Live Word Prediction ===")
print("Press Q to quit.")

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    timestamp_ms = int(time.time() * 1000)
    result = detector.detect_for_video(mp_image, timestamp_ms)

    hands = result.hand_landmarks or []

    if hands:
        colors = [(0, 255, 0), (255, 0, 0)]
        for idx, lms in enumerate(hands):
            color = colors[idx % 2]
            pts = [(int(lm.x * w), int(lm.y * h)) for lm in lms]
            for p in pts:
                cv2.circle(frame, p, 5, color, -1)
            for s, e in HAND_CONNECTIONS:
                if s < len(pts) and e < len(pts):
                    cv2.line(frame, pts[s], pts[e], color, 2)

        row = np.zeros(ROW_LENGTH, dtype=np.float32)
        for i, hand_lms in enumerate(hands[:NUM_HANDS]):
            for j, lm in enumerate(hand_lms):
                offset = i * FEATS_PER_HAND + j * NUM_COORDS
                row[offset] = lm.x
                row[offset + 1] = lm.y
                row[offset + 2] = lm.z

        wx, wy, wz = row[0], row[1], row[2]
        for j in range(NUM_LANDMARKS):
            idx = j * NUM_COORDS
            row[idx] -= wx
            row[idx + 1] -= wy
            row[idx + 2] -= wz
        max_abs = np.max(np.abs(row))
        if max_abs > 0:
            row /= max_abs

        if prev_row is not None:
            motion = float(np.mean(np.abs(row - prev_row)))
            if motion > MOTION_THRESHOLD and confidence > 0.85:
                last_spoken = ""
        prev_row = row.copy()

        buffer.append(row)
        if len(buffer) > FIXED_LEN:
            buffer.pop(0)
        frame_count += 1

        if frame_count % PREDICT_EVERY == 0:
            window = np.zeros((FIXED_LEN, ROW_LENGTH), dtype=np.float32)
            start = FIXED_LEN - len(buffer)
            window[start:] = np.array(buffer)
            inp = window.reshape(1, FIXED_LEN, ROW_LENGTH)
            probs = model.predict(inp, verbose=0)[0]
            top_idx = np.argmax(probs)
            predicted_word = class_names[top_idx]
            confidence = probs[top_idx]

            if predicted_word == 'nothing' or confidence <= 0.85:
                last_spoken = ''
        cv2.putText(frame, f"Hands detected: {len(hands)}", (20, 120),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)

        if confidence > 0.85:
            text = f"{predicted_word} ({confidence * 100:.1f}%)"
            color = (0, 255, 0)
            if predicted_word != last_spoken and predicted_word != "nothing":
                speak_async(predicted_word)
                last_spoken = predicted_word
        else:
            text = "..."
            color = (0, 165, 255)
    else:
        buffer.clear()
        frame_count = 0
        predicted_word = ""
        confidence = 0.0
        last_spoken = ""
        prev_row = None
        text = "Show your hand"
        color = (255, 255, 255)
        cv2.putText(frame, "Hands detected: 0", (20, 120),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)

    cv2.putText(frame, text, (20, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 2, color, 3)
    cv2.putText(frame, "Press Q to quit", (20, h - 20),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)

    cv2.imshow("SignVoice - Live Word Prediction", frame)

    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

cap.release()
detector.close()
cv2.destroyAllWindows()
print("Done.")
