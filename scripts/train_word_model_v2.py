import csv
from pathlib import Path

import numpy as np
from sklearn.model_selection import train_test_split
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout, Masking
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.utils import to_categorical

CSV_PATH = Path(__file__).resolve().parents[1] / "data" / "word_gestures_v2.csv"
MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "word_model_v2.h5"
LABELS_PATH = Path(__file__).resolve().parents[1] / "data" / "words" / "class_names_v2.npy"
MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
LABELS_PATH.parent.mkdir(parents=True, exist_ok=True)

FIXED_LEN = 60
ROW_LENGTH = 126

with open(CSV_PATH, "r") as f:
    reader = csv.reader(f)
    header = next(reader)
    rows = [row for row in reader if row]

labels = [row[0] for row in rows]
X_raw = [list(map(float, row[1:])) for row in rows]

class_names = sorted(set(labels))
label_to_idx = {n: i for i, n in enumerate(class_names)}

print(f"Total samples: {len(rows)}")
print(f"Classes ({len(class_names)}): {class_names}")
print()
for cn in class_names:
    cnt = labels.count(cn)
    print(f"  {cn}: {cnt}")

y_int = np.array([label_to_idx[l] for l in labels])
y = to_categorical(y_int, num_classes=len(class_names))

X = np.array(X_raw, dtype=np.float32).reshape(-1, FIXED_LEN, ROW_LENGTH)
print(f"\nX shape: {X.shape}")
print(f"y shape: {y.shape}")

min_count = min(labels.count(cn) for cn in class_names)
use_split = min_count >= 2 and len(class_names) > 1

if use_split:
    try:
        X_train, X_val, y_train, y_val = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y_int
        )
        print(f"\nTrain: {len(X_train)}, Val: {len(X_val)} (stratified 80/20 split)")
    except Exception:
        use_split = False

if not use_split:
    X_train, y_train = X, y
    X_val, y_val = None, None
    print("\nTraining on all data (no validation split)")

model = Sequential([
    Masking(mask_value=0.0, input_shape=(FIXED_LEN, ROW_LENGTH)),
    LSTM(128),
    Dropout(0.4),
    Dense(64, activation="relu"),
    Dropout(0.3),
    Dense(len(class_names), activation="softmax"),
])

model.compile(optimizer=Adam(), loss="categorical_crossentropy", metrics=["accuracy"])
model.summary()

if use_split:
    history = model.fit(X_train, y_train, epochs=200, batch_size=16,
                        validation_data=(X_val, y_val), verbose=2)
else:
    history = model.fit(X_train, y_train, epochs=200, batch_size=16, verbose=2)

final_train_acc = history.history["accuracy"][-1]
print(f"\nFinal training accuracy: {final_train_acc:.4f}")

if use_split:
    final_val_acc = history.history["val_accuracy"][-1]
    print(f"Final validation accuracy: {final_val_acc:.4f}")

preds = model.predict(X, verbose=0)
pred_classes = np.argmax(preds, axis=1)
true_classes = np.argmax(y, axis=1)

for i, cn in enumerate(class_names):
    mask = true_classes == i
    if mask.sum() > 0:
        acc = (pred_classes[mask] == i).mean()
        marker = " <-- LOW" if acc < 0.7 else ""
        print(f"  {cn}: {acc:.2%} ({mask.sum()} samples){marker}")

model.save(MODEL_PATH)
np.save(LABELS_PATH, np.array(class_names, dtype=object), allow_pickle=True)
print(f"\nModel saved to {MODEL_PATH}")
print(f"Labels saved to {LABELS_PATH}")
