# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller recipe for the self-contained SignVoice Windows backend."""

import os
from pathlib import Path

from PyInstaller.utils.hooks import collect_dynamic_libs

os.environ.setdefault("MPLBACKEND", "Agg")
ROOT = Path(SPEC).resolve().parent.parent

datas = [
    (str(ROOT / "models" / "rf_model_normalized.pkl"), "models"),
    (str(ROOT / "models" / "word_model_v2.h5"), "models"),
    (str(ROOT / "scripts" / "hand_landmarker.task"), "scripts"),
    (str(ROOT / "data" / "words" / "class_names_v2.npy"), "data/words"),
    (str(Path(__import__("mediapipe").__file__).parent / "tasks" / "c" / "__init__.py"), "mediapipe/tasks/c"),
]

a = Analysis(
    [str(ROOT / "backend" / "service.py")],
    pathex=[str(ROOT)],
    binaries=collect_dynamic_libs("mediapipe"),
    datas=datas,
    # RandomForest models are unpickled from a .pkl file, so PyInstaller
    # cannot discover the estimator module through normal import analysis.
    hiddenimports=["mediapipe.tasks.c", "sklearn.ensemble._forest"],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="signvoice-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name="signvoice-backend",
)
