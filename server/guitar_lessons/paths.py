"""Where the app keeps its data."""

import os
from pathlib import Path


def data_dir() -> Path:
    override = os.environ.get("GL_DATA_DIR")
    if override:
        path = Path(override)
    else:
        base = os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share"
        path = Path(base) / "GuitarLessons" / "data"
    path.mkdir(parents=True, exist_ok=True)
    return path
