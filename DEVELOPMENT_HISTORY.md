# SignVoice development history

SignVoice progressed from Python webcam recognition prototypes to a Windows desktop application with Letter Mode, Word Mode, text composition, and on-device speech. The earliest retained development evidence dates to **July 2026**. The integrated application source was first published to GitHub on **December 8, 2026**.

This is a retrospective based on local development artifacts. Dated logs establish when a run or backup was recorded. File timestamps support approximate dates for retained code and artifacts. Repository links point to the published implementation. Local evidence is identified by filename, checkpoint, or test case ID.

## July 2026 · Dataset preparation and model development

| Date supported by the records | Technical milestone | Supporting evidence |
| --- | --- | --- |
| Around July 4–5 | The early Python pipeline used OpenCV and MediaPipe to collect webcam hand landmarks and extract landmarks from alphabet images. The letter dataset combined image-derived landmarks with webcam samples. | Local `scripts/landmark_collector.py`, `data/asl_landmarks.csv`, and `data/my_hand_data.csv`. See the [image extraction script](scripts/extract_landmarks_from_images.py) and [webcam collection script](scripts/collect_my_data.py). |
| By July 7 | The v2 word pipeline prepared fixed-length sequences of **60 frames × 126 features** for an LSTM. The retained dataset contains **500 sequences**, 100 for each of **help, no, nothing, sorry, and yes**. The saved checkpoint and its label file are dated July 7. | Local `data/word_gestures_v2.csv` and `models/word_model_v2.h5`. See the [v2 training script](scripts/train_word_model_v2.py) and [label metadata](data/words/class_names_v2.npy). |
| By July 9 | The Random Forest letter pipeline normalized the 126-value hand feature vectors and trained a 200-tree classifier for A–Z. The retained `combined_landmarks.csv` contains **129,459 labeled rows**. The July notes describe a live letter prototype and a separate live word recognizer. | Local `PROJECT_CONTEXT.md` July 9 snapshot, `data/combined_landmarks.csv`, `data/normalized_landmarks.csv`, and `models/rf_model_normalized.pkl`. See the [normalization and training script](scripts/normalize_and_retrain.py), [letter prototype](scripts/live_spelling.py), and [word prototype](scripts/live_word_prediction.py). |

## August 2026 · Evidence gap

No dated SignVoice source, training, or test milestone was verified for August.

## September 2026 · Prototype runs and React UI

| Date | Technical milestone | Supporting evidence |
| --- | --- | --- |
| September 6 | The Python prototype ran and initialized TensorFlow and MediaPipe. The logs establish startup and inference setup for the version run that day. | Local `scripts/test_run.txt` and `scripts/test_output.txt`, including diagnostic timestamps. |
| September 10 | A full local snapshot preserved the Python collection and recognition code, datasets, and trained model checkpoints. | Local `pre-codex-full-20260910-211101/backup.log` and its accompanying snapshot. |
| September 20 | The React prototype ran under Vite. At that stage it showed simulated recognition, and the connection to the live Python backend was still pending. A separate UI archive preserves interface code and assets from this stage. | Local `signvoice-audit-2026-09-20.md` and `sign ui.tar` UI snapshot. |

## October 2026 · Desktop integration, text composition, and packaging

| Date | Technical milestone | Supporting evidence |
| --- | --- | --- |
| October 8 | The React UI switched to a local Python HTTP service and used an MJPEG stream for the live webcam view. Tauri started the Python child process and managed shutdown. The service reused the saved Random Forest and LSTM and deferred loading according to the selected mode. The status record reports successful TypeScript, frontend build, Python syntax, and Rust checks, plus a live camera startup and Random Forest load. | Local `PROJECT_STATUS.md` and `pre-backend-integration-20261008-161737`. See the [Python service](backend/service.py), [React adapter](tauri-app/frontend/src/services/httpAdapter.ts), and [Tauri entry point](tauri-app/src-tauri/src/main.rs). |
| October 9 | Dated checkpoints trace changes to separate Letter and Word buffers, word boundaries in composed text, and speech controls. | Local `pre-mode-buffer-separation-20261009-142654`, `pre-letter-word-boundaries-20261009-162713`, and `pre-letter-sentence-composer-20261009-171240`. See the [current application architecture](docs/architecture.md). |
| By October 12 | A Windows x64 installer for **SignVoice 1.0.2** was built. The packaging recipe includes the Python service, the inference assets, and the scikit-learn module required to load the serialized Random Forest. | Local `SignVoice_1.0.2_x64-setup.exe`, timestamped October 12. See the [PyInstaller recipe](backend/signvoice-backend.spec) and [Tauri bundle configuration](tauri-app/src-tauri/tauri.conf.json). |

## November 2026 · Preserved 1.0.2 test results

The test matrix preserved in early November records the following results for the 1.0.2 application. The individual test dates are unspecified in the retained record.

| Test cases | Recorded behavior |
| --- | --- |
| TC02–TC03 | The packaged backend launched after the dependency fix, and the webcam opened in the replacement build. |
| TC05, TC07, TC09 | Composed text played as a phrase, the five supported word labels were recognized in the manual checks, and History replay did not add a duplicate entry. |
| TC10–TC11 | Clear emptied the active text buffer. With no hand in view, recognition waited and resumed detection when a hand returned. |
| TC13–TC14 | Another app could open the camera after SignVoice closed. SignVoice installed and ran on a second Windows laptop. |

The retained November evidence documents testing outcomes. No new source implementation or training milestone was verified for that month. The dataset counts above describe the retained inputs, and the checks describe observed application behavior. Signer-independent accuracy remains unmeasured. See the [model and evaluation notes](models/README.md).

## December 8, 2026 · GitHub publication

The [source publication commit `4cbfdc7`](https://github.com/abhilash-flash1/SignVoice-ASL-to-Speech/commit/4cbfdc7457102bd55c2d404aff989ef360bbf376) added the integrated Python backend, React and Tauri desktop app, trained models, and Windows packaging recipe. July–November dates above describe the local evidence. The Git commit adding this document records when the retrospective was written.
