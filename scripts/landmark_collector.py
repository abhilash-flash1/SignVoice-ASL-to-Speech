import csv
import sys
import urllib.request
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

MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/"
    "hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task"
)
MODEL_PATH = Path("hand_landmarker.task")

DATA_DIR = Path("data")
DATA_DIR.mkdir(parents=True, exist_ok=True)
CSV_PATH = DATA_DIR / "landmarks.csv"

HEADER = ["label"] + [
    f"h{hand}_{lm}_{coord}"
    for hand in range(NUM_HANDS)
    for lm in range(NUM_LANDMARKS)
    for coord in ("x", "y", "z")
]

if not MODEL_PATH.exists():
    print(f"Downloading hand landmarker model from MediaPipe...")
    try:
        urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
        print("Download complete.")
    except Exception as e:
        print(f"ERROR: Failed to download model: {e}")
        sys.exit(1)

write_header = not CSV_PATH.exists()
fout = open(CSV_PATH, "a", newline="")
writer = csv.writer(fout)
if write_header:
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
    print("ERROR: Could not open webcam (VideoCapture(0) failed).")
    print("Make sure a camera is connected and not in use by another application.")
    fout.close()
    detector.close()
    sys.exit(1)

print("=== Landmark Collector ===")
print("Press 's' to save the current frame's landmarks + enter a label.")
print("Press 'q' to quit.")

HAND_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (0, 9), (9, 10), (10, 11), (11, 12),
    (0, 13), (13, 14), (14, 15), (15, 16),
    (0, 17), (17, 18), (18, 19), (19, 20),
    (5, 9), (9, 13), (13, 17),
]


def draw_landmarks(frame, landmarks_norm, h, w):
    h, w = frame.shape[:2]
    pts = [(int(lm.x * w), int(lm.y * h)) for lm in landmarks_norm]
    for p in pts:
        cv2.circle(frame, p, 4, (0, 255, 0), -1)
    for start, end in HAND_CONNECTIONS:
        if start < len(pts) and end < len(pts):
            cv2.line(frame, pts[start], pts[end], (255, 255, 255), 1)


while True:
    ret, frame = cap.read()
    if not ret:
        print("ERROR: Failed to grab frame from webcam.")
        break

    frame = cv2.flip(frame, 1)
    h_img, w_img = frame.shape[:2]

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    result = detector.detect(mp_image)

    hand_landmarks_list = result.hand_landmarks or []

    for landmarks_norm in hand_landmarks_list:
        draw_landmarks(frame, landmarks_norm, h_img, w_img)

    cv2.imshow("Landmark Collector - press 's' to save, 'q' to quit", frame)

    key = cv2.waitKey(1) & 0xFF
    if key == ord("q"):
        break
    elif key == ord("s"):
        row = np.zeros(ROW_LENGTH, dtype=np.float32)
        for i, landmarks_norm in enumerate(hand_landmarks_list[:NUM_HANDS]):
            for j, lm in enumerate(landmarks_norm):
                idx = i * FEATURES_PER_HAND + j * NUM_COORDS
                row[idx] = lm.x
                row[idx + 1] = lm.y
                row[idx + 2] = lm.z

        label = input("Enter label: ").strip()
        writer.writerow([label] + row.tolist())
        fout.flush()
        print(f"Saved: label='{label}' | hands detected={len(hand_landmarks_list)}")

cap.release()
cv2.destroyAllWindows()
fout.close()
detector.close()
print("Done.")
