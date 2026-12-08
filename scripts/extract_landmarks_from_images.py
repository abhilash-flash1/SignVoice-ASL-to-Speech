import csv
import sys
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

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_DIR = (
    BASE_DIR
    / "dataset"
    / "asl_alphabet_train"
    / "asl_alphabet_train"
)
MODEL_PATH = Path(__file__).resolve().parent / "hand_landmarker.task"
CSV_PATH = BASE_DIR / "data" / "asl_landmarks.csv"

LETTERS = [chr(c) for c in range(ord("A"), ord("Z") + 1)]

HEADER = ["label"] + [
    f"h{hand}_{lm}_{coord}"
    for hand in range(NUM_HANDS)
    for lm in range(NUM_LANDMARKS)
    for coord in ("x", "y", "z")
]

if not MODEL_PATH.exists():
    print(f"ERROR: Model file not found at {MODEL_PATH}")
    sys.exit(1)

if not DATASET_DIR.exists():
    print(f"ERROR: Dataset directory not found at {DATASET_DIR}")
    sys.exit(1)

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODEL_PATH)),
    running_mode=RunningMode.IMAGE,
    num_hands=NUM_HANDS,
    min_hand_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)
detector = HandLandmarker.create_from_options(options)

CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
fout = open(CSV_PATH, "w", newline="")
writer = csv.writer(fout)
writer.writerow(HEADER)
fout.flush()

SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
total_all = 0
per_letter = {}

for letter in LETTERS:
    folder = DATASET_DIR / letter
    if not folder.is_dir():
        print(f"WARNING: Folder '{letter}' not found, skipping.")
        continue

    image_paths = sorted(
        p for p in folder.iterdir()
        if p.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    total = len(image_paths)
    if total == 0:
        print(f"WARNING: No images found in folder '{letter}', skipping.")
        continue

    saved = 0
    for idx, img_path in enumerate(image_paths, start=1):
        try:
            img = cv2.imread(str(img_path))
            if img is None:
                continue

            rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            result = detector.detect(mp_image)

            hand_landmarks_list = result.hand_landmarks
            if not hand_landmarks_list:
                continue

            row = np.zeros(ROW_LENGTH, dtype=np.float32)
            for i, landmarks_norm in enumerate(hand_landmarks_list[:NUM_HANDS]):
                for j, lm in enumerate(landmarks_norm):
                    offset = i * FEATURES_PER_HAND + j * NUM_COORDS
                    row[offset] = lm.x
                    row[offset + 1] = lm.y
                    row[offset + 2] = lm.z

            writer.writerow([letter] + row.tolist())
            saved += 1
        except Exception:
            continue

        if saved % 100 == 0:
            print(f"[{letter}] {saved}/{total} processed...")

    per_letter[letter] = saved
    total_all += saved
    print(f"[{letter}] {saved}/{total} processed... done ({saved} saved)")

fout.close()
detector.close()

print()
for letter in LETTERS:
    count = per_letter.get(letter, 0)
    print(f"Letter {letter}: {count} rows saved")
print(f"Total rows: {total_all}")
