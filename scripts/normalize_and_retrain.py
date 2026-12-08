import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report
import joblib
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
CSV_PATH = BASE_DIR / "data" / "combined_landmarks.csv"
NORM_CSV_PATH = BASE_DIR / "data" / "normalized_landmarks.csv"
MODEL_PATH = BASE_DIR / "models" / "rf_model_normalized.pkl"

print("Loading data...")
df = pd.read_csv(CSV_PATH)
labels = df.iloc[:, 0].values
features = df.iloc[:, 1:].values.astype(np.float64)

print("Normalizing landmarks...")
for i in range(len(features)):
    row = features[i]
    wx, wy, wz = row[0], row[1], row[2]
    for j in range(21):
        idx = j * 3
        row[idx] -= wx
        row[idx + 1] -= wy
        row[idx + 2] -= wz
    max_abs = np.max(np.abs(row))
    if max_abs > 0:
        row /= max_abs

norm_df = pd.concat(
    [pd.Series(labels, name="label"),
     pd.DataFrame(features, columns=df.columns[1:])],
    axis=1
)
norm_df.to_csv(NORM_CSV_PATH, index=False)
print(f"Normalized data saved to {NORM_CSV_PATH}")

X_train, X_test, y_train, y_test = train_test_split(
    features, labels, test_size=0.2, random_state=42, stratify=labels
)

print("Training Random Forest (200 trees)...")
clf = RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=-1)
clf.fit(X_train, y_train)

y_pred = clf.predict(X_test)
print(f"\nAccuracy: {accuracy_score(y_test, y_pred):.4f}")
print(classification_report(y_test, y_pred))

MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(clf, MODEL_PATH)
print("Model saved successfully")
