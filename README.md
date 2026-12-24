# Guitar Lessons

A private guitar teacher app for one household. It runs on a Windows PC and is used in the browser.

- [Design](docs/superpowers/specs/2026-12-12-guitar-lessons-app-design.md)
- [Stage 1 roadmap](docs/superpowers/plans/2026-12-24-stage-1-roadmap.md)

## Working on the server

```
cd server
python -m venv .venv
.venv/bin/python -m pip install -e ".[dev]"
.venv/bin/python -m pytest
.venv/bin/python -m guitar_lessons serve    # then open http://127.0.0.1:47821
```

Set `GL_DATA_DIR` to keep test data away from your real data.
