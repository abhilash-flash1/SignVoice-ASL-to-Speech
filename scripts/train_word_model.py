import os
from pathlib import Path

import numpy as np
from sklearn.model_selection import train_test_split
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout, Masking
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.utils import to_categorical

LANDMARKS_DIR = Path(__file__).resolve().parents[1] / "data" / "words" / "landmarks"
CLASS_NAMES_PATH = Path(__file__).resolve().parents[1] / "data" / "words" / "class_names.npy"
MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "word_model.h5"
MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)

FIXED_LEN = 40

files = sorted([f for f in os.listdir(LANDMARKS_DIR) if f.endswith(".npy")])
print(f"Total .npy files found: {len(files)}")

data = []
labels = []

for f in files:
    gloss = f.split("_")[0]
    arr = np.load(LANDMARKS_DIR / f)
    seq = arr[:FIXED_LEN]
    if len(seq) < FIXED_LEN:
        pad = np.zeros((FIXED_LEN - len(seq), arr.shape[1]), dtype=np.float32)
        seq = np.vstack([seq, pad])
    data.append(seq)
    labels.append(gloss)

X = np.array(data, dtype=np.float32)
print(f"X shape: {X.shape}")

class_names = sorted(set(labels))
np.save(CLASS_NAMES_PATH, np.array(class_names, dtype=object), allow_pickle=True)
print(f"Classes ({len(class_names)}): {class_names}")

label_to_idx = {n: i for i, n in enumerate(class_names)}
y_int = np.array([label_to_idx[l] for l in labels])
y = to_categorical(y_int, num_classes=len(class_names))

for cn in class_names:
    cnt = sum(1 for l in labels if l == cn)
    print(f"  {cn}: {cnt} samples")

min_count = min(sum(1 for l in labels if l == cn) for cn in class_names)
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
    print("\nTraining on all data (no validation split — too few samples per class for stratification)")

model = Sequential([
    Masking(mask_value=0.0, input_shape=(FIXED_LEN, 126)),
    LSTM(64),
    Dropout(0.3),
    Dense(32, activation="relu"),
    Dense(len(class_names), activation="softmax"),
])

model.compile(optimizer=Adam(), loss="categorical_crossentropy", metrics=["accuracy"])
model.summary()

if use_split:
    history = model.fit(X_train, y_train, epochs=60, batch_size=8,
                        validation_data=(X_val, y_val), verbose=2)
else:
    history = model.fit(X_train, y_train, epochs=60, batch_size=8, verbose=2)

final_train_acc = history.history["accuracy"][-1]
final_train_loss = history.history["loss"][-1]
print(f"\nFinal training accuracy: {final_train_acc:.4f}")
print(f"Final training loss: {final_train_loss:.4f}")

if use_split:
    final_val_acc = history.history["val_accuracy"][-1]
    final_val_loss = history.history["val_loss"][-1]
    print(f"Final validation accuracy: {final_val_acc:.4f}")
    print(f"Final validation loss: {final_val_loss:.4f}")

preds = model.predict(X, verbose=0)
pred_classes = np.argmax(preds, axis=1)
true_classes = np.argmax(y, axis=1)

for i, cn in enumerate(class_names):
    mask = true_classes == i
    if mask.sum() > 0:
        acc = (pred_classes[mask] == i).mean()
        mark = " <-- LOW" if acc < 0.7 else ""
        print(f"  {cn}: {acc:.2%} ({mask.sum()} samples){mark}")

model.save(MODEL_PATH)
print(f"\nModel saved to {MODEL_PATH}")
