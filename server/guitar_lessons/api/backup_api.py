"""Routes for downloading a backup and restoring one. Parents only."""

import shutil
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, Request, UploadFile
from fastapi.responses import FileResponse

from .. import backup, db
from ..sessions import current_profile, require_parent


def parent_only(request: Request) -> None:
    # The connection closes before the route runs, because a restore waits for all of them.
    with db.open_for(request.app) as conn:
        require_parent(current_profile(request, conn))


router = APIRouter(prefix="/api", dependencies=[Depends(parent_only)])


@router.post("/backup")
def download_backup(request: Request, background: BackgroundTasks):
    state = request.app.state
    work = Path(tempfile.mkdtemp(prefix="download-", dir=state.data_dir))
    background.add_task(shutil.rmtree, work, ignore_errors=True)
    with state.gate.shared():
        file = backup.create(state.data_dir, work)
    return FileResponse(file, filename=file.name, media_type="application/zip", background=background)


@contextmanager
def _saved(upload: UploadFile, data_dir: Path) -> Iterator[Path]:
    with tempfile.TemporaryDirectory(prefix="upload-", dir=data_dir) as work:
        path = Path(work) / "backup.zip"
        with open(path, "wb") as out:
            shutil.copyfileobj(upload.file, out)
        yield path


@router.post("/restore/check")
def check_backup(file: UploadFile, request: Request):
    with _saved(file, request.app.state.data_dir) as path:
        return {"createdAt": backup.inspect(path)["createdAt"]}


@router.post("/restore", status_code=204)
def restore_backup(file: UploadFile, request: Request):
    state = request.app.state
    with _saved(file, state.data_dir) as path, state.gate.exclusive():
        backup.restore(state.data_dir, path)
        state.sessions.end_all()
