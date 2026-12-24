"""Commands: python -m guitar_lessons <command>"""

import argparse
from datetime import datetime

import uvicorn

from . import backup, db, paths, profiles
from .app import HOST, PORT, create_app


def serve() -> int:
    app = create_app(paths.data_dir())
    server = uvicorn.Server(uvicorn.Config(app, host=HOST, port=PORT, log_level="warning"))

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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="guitar_lessons")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("serve", help="run the app's server")
    reset = commands.add_parser("reset-pin", help="remove a forgotten PIN")
    reset.add_argument("name")
    commands.add_parser("backup", help="save a backup now")
    args = parser.parse_args(argv)
    if args.command == "backup":
        print(f"Saved {backup.run_now(paths.data_dir(), datetime.now())}")
        return 0
    if args.command == "reset-pin":
        return reset_pin(args.name)
    return serve()


if __name__ == "__main__":
    raise SystemExit(main())
