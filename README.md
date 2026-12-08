# SignVoice-ASL-to-Speech

SignVoice is a Windows desktop project that turns supported hand gestures into
on-screen text and speech. It gives a signer two ways to communicate from a
webcam: compose text from ASL A–Z fingerspelling or use one of five trained word gestures.
The goal is to demonstrate an assistive workflow from camera capture through
speech synthesis with local inference.

![SignVoice welcome screen with recognition modes and status, with the camera off](docs/welcome.png)

*Welcome screen from the project demonstration.*

## What it does

- **Letter Mode:** A scikit-learn Random Forest classifies A–Z from hand landmarks.
  A confidence and stability check controls when a prediction is added. The user
  can insert spaces, compose text and speak the buffer.
- **Word Mode:** A TensorFlow/Keras LSTM reads 60 frames of landmarks and predicts
  **help, no, nothing, sorry or yes**. Newly accepted words are buffered and spoken.
- **Desktop workflow:** Live preview, recognition status, text editing controls
  and session History with speech replay. The application runs on Windows and
  performs inference and speech synthesis on the device.

## Architecture

    Webcam → OpenCV → MediaPipe → normalized hand landmarks
                                     ├─ Random Forest → letter buffer
                                     └─ LSTM on 60 frames → word buffer
                                 React UI and pyttsx3 speech

OpenCV captures the video and MediaPipe detects up to two hands, each with 21
landmarks and three coordinates per landmark. The Python service prepares a
126-value feature row and runs inference for the selected mode. The React and
TypeScript interface uses Vite, Tailwind CSS and Zustand. Tauri 2 hosts it in
WebView2 and starts the service, which the UI calls on 127.0.0.1:8765.
See [architecture details](docs/architecture.md).

## Models and evaluation

The repository includes the required Random Forest, LSTM, word labels and MediaPipe
bundle. Git LFS distributes the approximately 258 MiB Random Forest. The local
letter training CSV contains 129,459 labeled rows across 26 classes. The word
training CSV contains 500 sequences across five classes. The
[model and dataset notes](models/README.md) describe the inputs, training scripts,
data exclusions and evaluation splits.

The project report records 14 passing functional and packaging checks, including
speech and History controls, camera release, and a second laptop installation. The
recognizer has a fixed word vocabulary and can confuse similar gestures. A
signer-independent accuracy figure is unavailable. The prototype is designed
for individual gestures and user-driven text composition.

## Run from source on Windows

Use Windows x64 with a webcam, Python 3.12 x64, Node.js 24 and pnpm 12. For
the desktop window, also install [Tauri's Windows prerequisites](https://v2.tauri.app/start/prerequisites/)
(Microsoft C++ Build Tools, WebView2 and Rust MSVC). Install the Tauri 2 CLI
once with `cargo install tauri-cli --version "^2" --locked`. Git LFS is
needed to fetch the letter model.

From PowerShell:

    git lfs install
    git clone https://github.com/abhilash-flash1/SignVoice-ASL-to-Speech.git
    Set-Location SignVoice-ASL-to-Speech
    git lfs pull

    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    $env:SIGNVOICE_PYTHON = (Resolve-Path .\.venv\Scripts\python.exe).Path
    $env:FIGMA_DEV_SERVER_HOST = '127.0.0.1'

    pnpm --dir tauri-app/frontend install --frozen-lockfile
    Set-Location tauri-app/src-tauri
    cargo tauri dev --config tauri.dev.conf.json

In the app, choose Letter or Word Mode and start recognition. Allow Windows
camera access if requested. Try a supported gesture, then use the text and
speech controls. The desktop app starts the Python service automatically. The
development config skips the installer resources so a clone can run from source.

### Browser development and service checks

For a browser preview of the real UI, start the service from the repository
root in one terminal using `.\.venv\Scripts\python.exe backend/service.py`.
In another terminal, run `pnpm --dir tauri-app/frontend dev --host 127.0.0.1`
and open [the local preview](http://localhost:8443). The service's idle
health endpoint can be checked with `Invoke-RestMethod http://127.0.0.1:8765/health`.
Close the standalone service before starting the desktop app so it can own the
port. In the browser, use the app's **Camera Stop** control before exiting the
preview.

### Build a Windows installer

From the repository root after source setup, install PyInstaller into the
virtual environment and build the backend resource bundle before packaging Tauri:

    .\.venv\Scripts\python.exe -m pip install pyinstaller
    .\.venv\Scripts\python.exe -m PyInstaller --noconfirm backend/signvoice-backend.spec
    New-Item -ItemType Directory -Force tauri-app/src-tauri/resources | Out-Null
    Copy-Item -Recurse dist/signvoice-backend tauri-app/src-tauri/resources/
    Set-Location tauri-app/src-tauri
    cargo tauri build --bundles nsis

Use a clean resources directory for a fresh bundle. The NSIS build output appears
under `tauri-app/src-tauri/target/release/bundle/nsis`. Windows may
download WebView2 during installation if it is missing. Runtime assets are bundled
by the packaging recipe.

## Project structure

    backend/                 Python recognition service and PyInstaller recipe
    data/words/              Model label metadata
    docs/                    Architecture, demonstration image and model license
    models/                  Trained letter and word models and training notes
    scripts/                 Collection, feature extraction, training and demo code
    tauri-app/frontend/       React and TypeScript desktop interface
    tauri-app/src-tauri/      Rust shell, build configuration, and icons
    requirements.txt         Python runtime dependencies
    requirements-training.txt  Optional script dependencies

## Next improvements

- Evaluate recognition across unseen signers and recording conditions.
- Collect a wider range of word gestures and improve rejection of unsupported input.
- Measure recognition latency and improve feedback when predictions are uncertain.
