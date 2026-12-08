import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
import joblib
from pathlib import Path

from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout
from tensorflow.keras.optimizers import Adam

BASE_DIR = Path(__file__).resolve().parent.parent
CSV_PATH = BASE_DIR / "data" / "word_gestures.csv"
MODEL_PATH = BASE_DIR / "models" / "lstm_model.h5"
LABELS_PATH = BASE_DIR / "models" / "lstm_labels.npy"

df = pd.read_csv(CSV_PATH)
print("Label counts:")
print(df["label"].value_counts().to_dict())

le = LabelEncoder()
y = le.fit_transform(df["label"].values)
np.save(LABELS_PATH, le.classes_)

X = df.iloc[:, 1:].values.astype(np.float32)
n_samples = X.shape[0]
X = X.reshape(n_samples, 30, 63)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

num_classes = len(le.classes_)
model = Sequential([
    LSTM(64, return_sequences=False, input_shape=(30, 63)),
    Dropout(0.3),
    Dense(32, activation="relu"),
    Dropout(0.3),
    Dense(num_classes, activation="softmax"),
])

model.compile(optimizer=Adam(), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
model.summary()

model.fit(X_train, y_train, epochs=50, batch_size=8, validation_split=0.2, verbose=2)

test_loss, test_acc = model.evaluate(X_test, y_test, verbose=0)
print(f"\nTest accuracy: {test_acc:.4f}")

model.save(MODEL_PATH)
print("LSTM model saved successfully")
