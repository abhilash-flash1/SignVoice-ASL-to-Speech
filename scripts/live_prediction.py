import cv2
import joblib
import mediapipe as mp
import numpy as np
from pathlib import Path
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions, RunningMode

BASE_DIR = Path(__file__).resolve().parent.parent
clf = joblib.load(BASE_DIR / "models" / "rf_model_normalized.pkl")
MODEL_PATH = Path(__file__).resolve().parent / "hand_landmarker.task"

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(MODEL_PATH)),
    running_mode=RunningMode.IMAGE,
    num_hands=1,
    min_hand_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)
detector = HandLandmarker.create_from_options(options)

CONNECTIONS = [
    (0,1),(1,2),(2,3),(3,4),
    (0,5),(5,6),(6,7),(7,8),
    (0,9),(9,10),(10,11),(11,12),
    (0,13),(13,14),(14,15),(15,16),
    (0,17),(17,18),(18,19),(19,20),
    (5,9),(9,13),(13,17)
]

cap = cv2.VideoCapture(0)

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    result = detector.detect(mp_image)

    hands = result.hand_landmarks

    if not hands:
        cv2.putText(frame, "Show your hand", (20, 60),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.5, (0, 255, 255), 3)
    else:
        lms = hands[0]
        pts = [(int(lm.x * w), int(lm.y * h)) for lm in lms]
        for p in pts:
            cv2.circle(frame, p, 5, (0, 255, 0), -1)
        for s, e in CONNECTIONS:
            cv2.line(frame, pts[s], pts[e], (255, 255, 255), 2)

        row = np.zeros(126, dtype=np.float32)
        for j, lm in enumerate(lms[:21]):
            row[j*3] = lm.x
            row[j*3+1] = lm.y
            row[j*3+2] = lm.z

        wx, wy, wz = row[0], row[1], row[2]
        for j in range(21):
            idx = j * 3
            row[idx] -= wx
            row[idx + 1] -= wy
            row[idx + 2] -= wz
        max_abs = np.max(np.abs(row))
        if max_abs > 0:
            row /= max_abs

        probs = clf.predict_proba([row])[0]
        idx = np.argmax(probs)
        letter = clf.classes_[idx]
        conf = probs[idx]

        if conf >= 0.75:
            text = f"{letter} ({conf*100:.1f}%)"
            color = (0, 255, 0)
        else:
            text = f"? ({conf*100:.1f}%)"
            color = (0, 165, 255)

        cv2.putText(frame, text, (20, 60),
                    cv2.FONT_HERSHEY_SIMPLEX, 2, color, 3)

    cv2.imshow("SignVoice - Live Prediction (Q to quit)", frame)
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()
detector.close()
