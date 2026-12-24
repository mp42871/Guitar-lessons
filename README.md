# Guitar Lessons

A private guitar teacher app for one household. It runs on a Windows PC and is used in the browser.

- [Design](docs/superpowers/specs/2026-12-12-guitar-lessons-app-design.md)
- [Stage 1 roadmap](docs/superpowers/plans/2026-12-24-stage-1-roadmap.md)

## Installing on the home PC

1. On GitHub, open `windows/install.ps1` and choose **Download raw file**.
2. Open **PowerShell** from the Start menu, paste this and press Enter:

   ```
   powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\install.ps1"
   ```
3. If a GitHub window opens, sign in with the GitHub account that owns this project.
4. Open **Guitar Lessons** from the desktop icon.

To get a newer version later, open **Update Guitar Lessons** from the Start menu. It saves a backup first,
and goes back to the version you had if anything goes wrong.

Everyone's progress is kept in `%LOCALAPPDATA%\GuitarLessons\data`, away from the app itself.

### Forgotten parent PIN

Open **PowerShell** on the home PC and run this, with the parent's name as it appears in the app. It removes the PIN;
then set a new one in Settings.

```
& "$env:LOCALAPPDATA\GuitarLessons\venv\Scripts\python.exe" -m guitar_lessons reset-pin "Name"
```

### If the app won't open

Run `install.ps1` again. It gets the newest version and keeps everyone's progress.

## Working on the server

```
cd server
python -m venv .venv
.venv/bin/python -m pip install -e ".[dev]"
.venv/bin/python -m pytest
.venv/bin/python -m guitar_lessons serve    # then open http://127.0.0.1:47821
```

Set `GL_DATA_DIR` to keep test data away from your real data.

## Working on the screens

```
cd web
npm ci
npm run dev          # with the server above running; then open the address it prints
npm test             # quick tests
npm run build        # puts the finished screens into the server; commit the result
npm run e2e          # browser tests, on the built screens
npm run check-clips  # asks YouTube whether each clip still works
```
