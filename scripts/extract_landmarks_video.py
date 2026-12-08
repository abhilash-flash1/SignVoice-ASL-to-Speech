import os
import sys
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
FEATS_PER_HAND = NUM_LANDMARKS * NUM_COORDS
ROW_LENGTH = NUM_HANDS * FEATS_PER_HAND

HAND_MODEL_PATH = Path(sys.argv[0]).resolve().parent / "hand_landmarker.task"
VIDEO_DIR = Path(__file__).resolve().parents[1] / "data" / "words" / "videos"
OUT_DIR = Path(__file__).resolve().parents[1] / "data" / "words" / "landmarks"

if not HAND_MODEL_PATH.exists():
    print(f"ERROR: Hand model not found at {HAND_MODEL_PATH}")
    exit(1)

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(HAND_MODEL_PATH)),
    running_mode=RunningMode.VIDEO,
    num_hands=NUM_HANDS,
    min_hand_detection_confidence=0.4,
    min_tracking_confidence=0.4,
)
detector = HandLandmarker.create_from_options(options)

OUT_DIR.mkdir(parents=True, exist_ok=True)

video_files = sorted([
    f for f in os.listdir(VIDEO_DIR)
    if f.endswith(".mp4") and os.path.getsize(os.path.join(VIDEO_DIR, f)) > 1000
])

processed, skipped, errored = 0, 0, 0

for vf in video_files:
    stem = os.path.splitext(vf)[0]
    out_path = OUT_DIR / f"{stem}.npy"

    if out_path.exists():
        skipped += 1
        continue

    video_path = VIDEO_DIR / vf
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        print(f"ERROR: Cannot open {vf}")
        errored += 1
        continue

    frames_data = []
    frame_count = 0
    read_error = False
    base_ts = int(time.time() * 1000)

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        result = detector.detect_for_video(mp_image, base_ts + frame_count)
        hands = result.hand_landmarks or []

        row = np.zeros(ROW_LENGTH, dtype=np.float32)
        for i, lms in enumerate(hands[:NUM_HANDS]):
            for j, lm in enumerate(lms):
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

        frames_data.append(row)
        frame_count += 1

    cap.release()

    if frame_count == 0:
        print(f"SKIP: {vf} (0 frames)")
        errored += 1
        continue

    arr = np.array(frames_data, dtype=np.float32)
    np.save(out_path, arr)
    processed += 1
    print(f"DONE: {stem} -> {arr.shape[0]} frames")

detector.close()

print(f"\nTotal: {processed} processed, {skipped} skipped, {errored} errored")
