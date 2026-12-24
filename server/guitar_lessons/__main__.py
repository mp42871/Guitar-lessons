"""Commands: python -m guitar_lessons <command>"""

import argparse

import uvicorn

from . import paths
from .app import HOST, PORT, create_app


def serve() -> int:
    app = create_app(paths.data_dir())
    server = uvicorn.Server(uvicorn.Config(app, host=HOST, port=PORT, log_level="warning"))

    def stop() -> None:
        server.should_exit = True

    app.state.stop = stop
    server.run()
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="guitar_lessons")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("serve", help="run the app's server")
    parser.parse_args(argv)
    return serve()


if __name__ == "__main__":
    raise SystemExit(main())
