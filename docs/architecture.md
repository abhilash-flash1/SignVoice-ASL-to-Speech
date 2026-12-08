# SignVoice architecture

1. **Desktop UI.** Tauri 2 hosts a React and TypeScript interface in WebView2 on Windows.
   The Zustand store and HTTP adapter coordinate mode selection, status, predictions,
   the camera preview, text and speech controls.
2. **Local service.** The Tauri process starts the Python service and owns its lifetime.
   The UI calls the service over HTTP/JSON at 127.0.0.1:8765 and uses the MJPEG preview.
3. **Computer vision.** OpenCV reads one webcam. The service mirrors the image, converts
   it from BGR to RGB, and runs MediaPipe Tasks Hand Landmarker in video mode. It
   keeps room for two hands with 21 landmarks and three coordinates each. Unused
   slots stay zero. Preprocessing subtracts the first wrist from the first hand's
   coordinates and scales the complete 126-value vector.
4. **Letter Mode.** The Random Forest scores A–Z from one feature row. The application
   uses a 0.75 confidence threshold, a motion check and a 15-frame stability counter.
   It suppresses repeated commits while the same pose is held. The user can insert spaces
   with the UI or the two-fist gesture and request speech for composed text.
5. **Word Mode.** The LSTM scores five trained gestures from a rolling 60 × 126 window.
   The service evaluates the full window every three frames, applies a score threshold
   above 0.85 and suppresses consecutive repeats of the same accepted label. A newly
   accepted word is appended and sent to speech.
6. **Output.** The frontend displays predictions and buffer contents. pyttsx3
   uses an installed Windows voice. History is held in the service process, and
   replay can speak an entry without adding another one.

The runtime uses the selected mode for inference. The two models share the webcam
and landmark detector. A missing hand produces a waiting state and resets the
temporary recognition state. See the [model notes](../models/README.md).
