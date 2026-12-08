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

NUM_HANDS = 2
NUM_LANDMARKS = 21
NUM_COORDS = 3
FEATURES_PER_HAND = NUM_LANDMARKS * NUM_COORDS
ROW_LENGTH = NUM_HANDS * FEATURES_PER_HAND

SCRIPT_DIR = Path(__file__).resolve().parent
MODEL_PATH = SCRIPT_DIR / "hand_landmarker.task"
CSV_PATH = SCRIPT_DIR.parent / "data" / "my_hand_data.csv"

letter = input("Enter letter to collect (A-Z): ").strip().upper()

if not MODEL_PATH.exists():
    print(f"ERROR: Model not found at {MODEL_PATH}")
    exit(1)

write_header = not CSV_PATH.exists()
fout = open(CSV_PATH, "a", newline="")
writer = csv.writer(fout)
if write_header:
    HEADER = ["label"] + [
        f"h{hand}_{lm}_{coord}"
        for hand in range(NUM_HANDS)
        for lm in range(NUM_LANDMARKS)
        for coord in ("x", "y", "z")
    ]
    writer.writerow(HEADER)
    fout.flush()

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODEL_PATH)),
    running_mode=RunningMode.IMAGE,
    num_hands=NUM_HANDS,
    min_hand_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)
detector = HandLandmarker.create_from_options(options)

cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("ERROR: Could not open webcam.")
    detector.close()
    fout.close()
    exit(1)

HAND_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (0, 9), (9, 10), (10, 11), (11, 12),
    (0, 13), (13, 14), (14, 15), (15, 16),
    (0, 17), (17, 18), (18, 19), (19, 20),
    (5, 9), (9, 13), (13, 17),
]

sample_count = 0
flash_until = 0

print(f"Collecting letter: {letter}")

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    result = detector.detect(mp_image)

    hand_landmarks_list = result.hand_landmarks or []

    for landmarks_norm in hand_landmarks_list:
        pts = [(int(lm.x * w), int(lm.y * h)) for lm in landmarks_norm]
        for p in pts:
            cv2.circle(frame, p, 4, (0, 255, 0), -1)
        for start, end in HAND_CONNECTIONS:
            if start < len(pts) and end < len(pts):
                cv2.line(frame, pts[start], pts[end], (255, 255, 255), 1)

    cv2.putText(frame, f"Letter: {letter}", (20, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 2, (0, 255, 0), 3)

    cv2.putText(frame, f"Count: {sample_count}", (w - 200, 40),
                cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)

    cv2.putText(frame, "Press S to save  |  Press Q to quit", (20, h - 20),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)

    if time.time() < flash_until:
        cv2.putText(frame, f"SAVED! ({sample_count})", (w // 2 - 140, h // 2),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.5, (0, 255, 0), 3)

    cv2.imshow("Collect My Data", frame)

    key = cv2.waitKey(1) & 0xFF
    if key == ord("q"):
        break
    elif key == ord("s"):
        if hand_landmarks_list:
            row = np.zeros(ROW_LENGTH, dtype=np.float32)
            for i, landmarks_norm in enumerate(hand_landmarks_list[:NUM_HANDS]):
                for j, lm in enumerate(landmarks_norm):
                    offset = i * FEATURES_PER_HAND + j * NUM_COORDS
                    row[offset] = lm.x
                    row[offset + 1] = lm.y
                    row[offset + 2] = lm.z

            writer.writerow([letter] + row.tolist())
            fout.flush()
            sample_count += 1
            flash_until = time.time() + 0.5
            print(f"Saved {letter} #{sample_count}")
        else:
            cv2.putText(frame, "No hand detected!", (20, 120),
                        cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 255), 2)

cap.release()
cv2.destroyAllWindows()
detector.close()
fout.close()
print(f"Done. Total samples saved for {letter}: {sample_count}")
