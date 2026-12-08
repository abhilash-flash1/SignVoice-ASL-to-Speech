import csv
import time
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import (
    HandLandmarker,
    HandLandmarkerOptions,
    RunningMode,
)

FIXED_LEN = 60
NUM_HANDS = 2
NUM_LANDMARKS = 21
NUM_COORDS = 3
FEATS_PER_HAND = NUM_LANDMARKS * NUM_COORDS
ROW_LENGTH = NUM_HANDS * FEATS_PER_HAND
SAMPLES_PER_SESSION = 100

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BASE_DIR / "scripts" / "hand_landmarker.task"
CSV_PATH = BASE_DIR / "data" / "word_gestures_v2.csv"

word = input("Enter word label: ").strip().lower()
print(f"Collecting samples for '{word}'")

CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
write_header = not CSV_PATH.exists()
if write_header:
    with open(CSV_PATH, "w", newline="") as f:
        w = csv.writer(f)
        header = ["label"] + [
            f"f{f}_{j}" for f in range(FIXED_LEN) for j in range(ROW_LENGTH)
        ]
        w.writerow(header)

sample_count = 0
if CSV_PATH.exists():
    with open(CSV_PATH, "r") as f:
        r = csv.reader(f)
        next(r, None)
        sample_count = sum(1 for row in r if row and row[0] == word)

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODEL_PATH)),
    running_mode=RunningMode.IMAGE,
    num_hands=NUM_HANDS,
    min_hand_detection_confidence=0.4,
)
detector = HandLandmarker.create_from_options(options)

cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("ERROR: Could not open webcam.")
    detector.close()
    exit(1)

HAND_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (0, 9), (9, 10), (10, 11), (11, 12),
    (0, 13), (13, 14), (14, 15), (15, 16),
    (0, 17), (17, 18), (18, 19), (19, 20),
    (5, 9), (9, 13), (13, 17),
]

state = "ready"
session_count = 0
session_target = SAMPLES_PER_SESSION
stage_start = 0.0
recording_buffer = []
q_pressed = False
paused = False
pause_start = 0.0

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    result = detector.detect(mp_image)
    hands = result.hand_landmarks or []

    now = time.time()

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

    if q_pressed and state != "ready":
        state = "ready"
        q_pressed = False
        paused = False
        pause_start = 0.0

    if not paused:
        if state == "get_ready":
            if now - stage_start >= 2.0:
                state = "countdown"
                stage_start = now

        elif state == "countdown":
            if now - stage_start >= 4.0:
                state = "recording"
                recording_buffer = []

        elif state == "recording":
            if hands:
                row = np.zeros(ROW_LENGTH, dtype=np.float32)
                for i, hand_lms in enumerate(hands[:NUM_HANDS]):
                    for j, lm in enumerate(hand_lms):
                        offset = i * FEATS_PER_HAND + j * NUM_COORDS
                        row[offset] = lm.x
                        row[offset + 1] = lm.y
                        row[offset + 2] = lm.z
                recording_buffer.append(row)
            else:
                recording_buffer.append(np.zeros(ROW_LENGTH, dtype=np.float32))

            if len(recording_buffer) >= FIXED_LEN:
                for frame_data in recording_buffer:
                    if np.any(frame_data):
                        wx, wy, wz = frame_data[0], frame_data[1], frame_data[2]
                        for j in range(NUM_LANDMARKS):
                            idx = j * NUM_COORDS
                            frame_data[idx] -= wx
                            frame_data[idx + 1] -= wy
                            frame_data[idx + 2] -= wz
                        max_abs = np.max(np.abs(frame_data))
                        if max_abs > 0:
                            frame_data /= max_abs

                flat = np.concatenate(recording_buffer).astype(np.float32)

                with open(CSV_PATH, "a", newline="") as f:
                    csv.writer(f).writerow([word] + flat.tolist())

                sample_count += 1
                session_count += 1
                state = "saved"
                stage_start = now

        elif state == "saved":
            if now - stage_start >= 1.0:
                if session_count >= session_target:
                    state = "session_complete"
                    stage_start = now
                else:
                    state = "countdown"
                    stage_start = now

        elif state == "session_complete":
            if now - stage_start >= 3.0:
                state = "ready"

    status_text = state.upper()
    if state == "ready":
        status_text = "READY"
    elif state == "get_ready":
        status_text = "GET READY"
    elif state == "countdown":
        status_text = "COUNTDOWN"
    elif state == "recording":
        status_text = "RECORDING"
    elif state == "saved":
        status_text = "SAVED"
    elif state == "session_complete":
        status_text = "COMPLETE"

    cv2.putText(frame, word, (20, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 2, (0, 255, 0), 3)

    cv2.putText(frame, f"#{sample_count}", (w - 120, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 1.5, (100, 200, 255), 3)

    cv2.putText(frame, status_text, (w // 2 - 100, 40),
                cv2.FONT_HERSHEY_SIMPLEX, 1, (200, 200, 200), 2)

    if state == "get_ready":
        cv2.putText(frame, "GET READY...", (w // 2 - 200, h // 2 + 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 2, (255, 255, 0), 3)

    elif state == "countdown":
        elapsed = now - stage_start
        if elapsed < 1.0:
            cd_text = "3"
        elif elapsed < 2.0:
            cd_text = "2"
        elif elapsed < 3.0:
            cd_text = "1"
        else:
            cd_text = "GO!"
        (tw, _), _ = cv2.getTextSize(cd_text, cv2.FONT_HERSHEY_SIMPLEX, 6, 5)
        cd_color = (0, 255, 0) if cd_text == "GO!" else (255, 255, 255)
        cv2.putText(frame, cd_text, ((w - tw) // 2, h // 2 + 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 6, cd_color, 5)

        sample_num = session_count + 1
        cv2.putText(frame, f"Sample {sample_num} of {session_target}",
                    (w // 2 - 120, h // 2 + 100),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (200, 200, 200), 1)

    elif state == "recording":
        bar_x, bar_y = 50, h - 80
        bar_w, bar_h = w - 100, 20
        fill = int(bar_w * len(recording_buffer) / FIXED_LEN)
        cv2.rectangle(frame, (bar_x, bar_y), (bar_x + bar_w, bar_y + bar_h),
                      (255, 255, 255), 2)
        if fill > 0:
            cv2.rectangle(frame, (bar_x, bar_y), (bar_x + fill, bar_y + bar_h),
                          (0, 0, 255), -1)
        prog = f"{len(recording_buffer)}/{FIXED_LEN}"
        cv2.putText(frame, prog, (bar_x + bar_w + 10, bar_y + 16),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)

        sample_num = session_count + 1
        cv2.putText(frame, f"Sample {sample_num} of {session_target}",
                    (w // 2 - 120, h // 2 + 60),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (200, 200, 255), 2)

    elif state == "saved":
        cv2.putText(frame, f"SAVED! ({session_count}/{session_target})",
                    (w // 2 - 160, h // 2 + 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 2, (0, 255, 255), 3)

        if session_count < session_target:
            cv2.putText(frame, "Next sample starting...", (w // 2 - 120, h // 2 + 70),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (200, 200, 200), 1)

    elif state == "session_complete":
        msg = f"SESSION COMPLETE! {session_count} samples saved"
        (tw, _), _ = cv2.getTextSize(msg, cv2.FONT_HERSHEY_SIMPLEX, 1.2, 3)
        cv2.putText(frame, msg,
                    ((w - tw) // 2, h // 2 + 10),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 255, 0), 3)

    if paused:
        cv2.putText(frame, "PAUSED", (w // 2 - 130, h // 2 - 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 3, (0, 255, 255), 4)
        cv2.putText(frame, "Press P to resume", (w // 2 - 170, h // 2 + 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 255, 255), 2)
        cv2.putText(frame, "|| PAUSED", (w - 170, 100),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)

    cv2.putText(frame, "[S] Start Session (100 samples)  [Q] Quit  [P] Pause", (20, h - 20),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)

    cv2.imshow("SignVoice - Word Gesture Collector", frame)

    key = cv2.waitKey(1) & 0xFF
    if key == ord("q"):
        if state == "ready":
            break
        else:
            q_pressed = True
    elif key in (ord("p"), ord("P")):
        if state in ("get_ready", "countdown", "saved"):
            if not paused:
                paused = True
                pause_start = now
            else:
                stage_start += now - pause_start
                paused = False
    elif key in (ord("s"), ord("S")):
        if state == "ready":
            session_count = 0
            session_target = SAMPLES_PER_SESSION
            state = "get_ready"
            stage_start = now
            paused = False

cap.release()
detector.close()
cv2.destroyAllWindows()
print(f"Done. Total samples for '{word}': {sample_count}")
