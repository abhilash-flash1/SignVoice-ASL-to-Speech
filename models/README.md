# Models and training data

| Runtime file | Role | Distribution |
| --- | --- | --- |
| models/rf_model_normalized.pkl | 200-tree scikit-learn Random Forest, 126 input features and 26 letter classes | Git LFS, 270,550,201 bytes |
| models/word_model_v2.h5 | TensorFlow/Keras LSTM, 60 × 126 input and five outputs | Git |
| data/words/class_names_v2.npy | Ordered output labels: help, no, nothing, sorry, yes | Git |
| scripts/hand_landmarker.task | MediaPipe palm and hand landmark model bundle | Git |

Use a Git LFS clone to retrieve the actual Random Forest file. If it is a
small text pointer, run git lfs pull from the repository root. Load the
Joblib and NumPy artifacts only from a trusted copy of this repository.
The Random Forest was saved with scikit-learn 1.9.0. The Keras model
metadata records Keras 3.15.0.

## Local data inventory

The letter training input, data/combined_landmarks.csv, contains **129,459
labeled rows** across 26 classes. Each row has 126 features. The source workspace
also contains an image-to-landmarks pipeline and scripts for webcam landmark
collection. The word training input, data/word_gestures_v2.csv, contains **500
sequences**, 100 per class, flattened to 7,560 values each. Counts come from
the local CSVs and describe data volume.

The image dataset, private videos and landmark training CSVs stay in the
original workspace. The runtime needs only the files in the table. Training
scripts are provided as implementation references. Reproducing training requires
the original or separately sourced data in the expected formats. Some older
scripts train experimental model variants and are separate from the desktop
application's inference paths. Use a separate working copy for retraining because
training scripts write checkpoints.

## Evaluation

The letter training script uses a stratified 80/20 row split. The v2 word script
attempts a stratified 80/20 split of gesture sequences and falls back to
training on all data when the split is unavailable. These scripts do not
establish a signer-independent evaluation. The project report records 14
passing functional and packaging checks, including camera lifecycle, speech,
buffer and History actions, and installation on a second Windows laptop.
The repository does not provide a retained evaluation result that ties a
held-out accuracy score to the published model files.

## Third-party model

The bundled Hand Landmarker matches Google's unmodified
[float16 v1 download](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task).
See the upstream [model card](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full)
and [Apache 2.0 license](../docs/Apache-2.0.txt).
