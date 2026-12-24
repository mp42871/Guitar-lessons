"""Commands: python -m guitar_lessons <command>"""

import argparse
import logging
import tempfile
import traceback
from datetime import datetime
from pathlib import Path

import uvicorn

from . import backup, db, launch, paths, profiles
from .app import HOST, PORT, create_app


def serve() -> int:
    data_dir = paths.data_dir()
    logging.basicConfig(level=logging.WARNING, handlers=[launch.log_handler(data_dir)])
    try:
        app = create_app(data_dir)
    except Exception:
        logging.exception("The app couldn't open its data")
        return 1
    # log_config=None: with no console window there's nowhere to print
    server = uvicorn.Server(
        uvicorn.Config(app, host=HOST, port=PORT, log_config=None, access_log=False)
    )

    def stop() -> None:
        server.should_exit = True

    app.state.stop = stop
    server.run()
    return 0


def reset_pin(name: str) -> int:
    conn = db.connect(paths.data_dir())
    try:
        for person in profiles.list_all(conn):
            if person.name.casefold() == name.casefold():
                profiles.set_pin(conn, person.id, None)
                print(f"{person.name} no longer has a PIN.")
                return 0
    finally:
        conn.close()
    print(f"There's nobody called {name}.")
    return 1


def check() -> int:
    """Try this version on a copy of the data. The updater runs it before switching over."""
    data_dir = paths.data_dir()
    with tempfile.TemporaryDirectory(prefix="check-", dir=data_dir) as work:
        try:
            if (data_dir / db.FILE_NAME).exists():
                backup.copy_database(data_dir, Path(work) / db.FILE_NAME)
            create_app(Path(work))
        except Exception:
            traceback.print_exc()
            return 1
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="guitar_lessons")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("serve", help="run the app's server")
    reset = commands.add_parser("reset-pin", help="remove a forgotten PIN")
    reset.add_argument("name")
    commands.add_parser("backup", help="save a backup now")
    commands.add_parser("launch", help="start the app and open it in the browser")
    commands.add_parser("check", help="test this version on a copy of the data")
    args = parser.parse_args(argv)
    if args.command == "launch":
        return launch.main()
    if args.command == "check":
        return check()
    if args.command == "backup":
        print(f"Saved {backup.run_now(paths.data_dir(), datetime.now())}")
        return 0
    if args.command == "reset-pin":
        return reset_pin(args.name)
    return serve()


if __name__ == "__main__":
    raise SystemExit(main())
