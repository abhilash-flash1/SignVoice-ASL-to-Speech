# Python recognition service

The development desktop shell starts this service using the Python interpreter selected by
the SIGNVOICE_PYTHON environment variable, or the Python 3.12 launcher by default.
An installed build starts the bundled executable instead.

The service listens on loopback at port 8765 by default. Its HTTP API exposes status,
recognition and camera controls, text buffers, History and speech, plus an MJPEG
preview. The four local inference assets must be present when the service starts.
The webcam and models are initialized as needed.

See the [root README](../README.md) for setup and [architecture](../docs/architecture.md)
for the inference flow.
