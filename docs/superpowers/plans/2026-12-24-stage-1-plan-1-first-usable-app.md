# Stage 1, Plan 1: First Usable App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A private Windows app, opened from a desktop icon, with household profiles, backup, a tuner, a metronome and a chord library that shows moving finger dots and clips of real players.

**Architecture:** A Python server on `127.0.0.1` stores data in SQLite and serves a prebuilt React app. All sound, microphone and 3D work happens in the browser. A small launcher starts the server without a console window and opens the browser.

**Tech Stack:** Python 3.13, FastAPI 0.168, uvicorn 0.58, pytest 9; React 19, TypeScript 7.1, Vite 8, Vitest 5, Playwright 1.66, three.js 0.188; Node 24 for development only; PowerShell for setup.

**Spec:** `docs/superpowers/specs/2026-12-12-guitar-lessons-app-design.md`. The roadmap is `2026-12-24-stage-1-roadmap.md`, in this folder.

**Reference:** `docs/reference/example-lesson.html` is the example lesson the owner approved. Its guitar neck, dots, string vibration and camera views are the source for Task 8. It uses three.js 0.147, so its color and light settings need converting.

## Global Constraints

- The server listens only on `127.0.0.1`, port `47821`. The port is fixed because Spotify sign-in will need a fixed address.
- All data lives under `%LOCALAPPDATA%\GuitarLessons`: code in `app\`, data in `data\`. The `GL_DATA_DIR` environment variable overrides `data\` for tests.
- Windows only for the finished app. Browsers: Edge or Chrome. Desktop screens from 1024 px wide.
- Everything in this plan except clips works with no internet. No fonts, scripts or sounds load from a CDN.
- The built front end is committed in `server/guitar_lessons/web/`. The home PC never needs Node.
- **Never draw, model or generate a hand.** Dots show finger positions and clips show hands.
- Finger dots are solid when pressing, hollow when lifted, always numbered, and never faded. Colors: finger 1 `#ff7a59`, 2 `#ffd166`, 3 `#62c6f2`, 4 `#b79cf7`.
- Strings are numbered 1 (thin, high E) to 6 (thick, low E) everywhere, in code and on screen.
- Look: a modern, dark music app for a teenager. Not a kids' game, not homework. Plain, friendly wording.
- No lyrics, copyrighted songs or tabs in the repo. Every bundled third-party file is listed in `THIRD_PARTY.md` with its license.
- Use superpowers:test-driven-development for all logic.

## Review Focus

1. **The icon is clicked twice, or the app is already running.** A second click opens another browser tab and never starts a second server. (Task 12)
2. **The microphone is missing, blocked by Windows, or used by another app.** The tuner says which one and how to fix it. (Task 10)
3. **The backup folder is gone,** for example because OneDrive was signed out. The app still starts, and Settings shows that the backup failed. (Task 4)
4. **Someone restores the wrong or a damaged file.** Nothing changes, and the message says why. (Task 4)
5. **A clip was removed or there's no internet.** The backup clip is tried, then a short message appears. The dots and sound still work. (Task 11)

## File Structure

```
server/
  pyproject.toml
  guitar_lessons/
    __main__.py      commands: serve, launch, backup, reset-pin
    paths.py         where data lives
    app.py           builds the FastAPI app, security checks, serves web/
    db.py            SQLite connection and schema upgrades
    profiles.py      profile rules and PINs (no web code)
    sessions.py      who is playing in each browser
    backup.py        backup, restore, weekly backup (no web code)
    launch.py        start or find the server, open the browser
    api/             profiles_api.py, settings_api.py, backup_api.py
    web/             the built front end (generated, committed)
  tests/
web/
  src/
    api.ts           typed calls to the server
    app/             shell, routes, profile context
    ui/              shared buttons, cards, dialogs, theme tokens
    music/           notes.ts, chords.ts, geometry.ts (pure functions)
    audio/           context.ts, sampler.ts, metronome.ts, pitch.ts, mic.ts
    neck/            ChordDiagram.tsx, Neck3D.tsx, dots.ts
    clips/           clips.json, clips.ts, ClipPlayer.tsx
    pages/           WhosPlaying, FirstRun, Home, Tuner, Metronome, Chords, Settings
  public/samples/    guitar notes
  e2e/               Playwright tests
windows/             install.ps1, update.ps1, make-shortcuts.ps1, icon.ico
.github/workflows/ci.yml
```

---

### Task 1: Local server that only this computer can use

**Files:**
- Create: `server/pyproject.toml`, `server/guitar_lessons/{__init__,__main__,paths,app}.py`, `.github/workflows/ci.yml`, `.gitignore`, `README.md`
- Test: `server/tests/test_app.py`, `server/tests/conftest.py`

**Interfaces:**
- Produces: `paths.data_dir() -> Path` (creates it if missing); `app.create_app(data_dir: Path) -> FastAPI`; `GET /api/health -> {"app": "guitar-lessons", "version": str}`; constants `app.HOST = "127.0.0.1"`, `app.PORT = 47821`; pytest fixtures `app` and `client` (a `TestClient` with base URL `http://127.0.0.1:47821` and header `X-Guitar-App: 1`, using `tmp_path` for data)

- [ ] **Step 1: Write the failing tests**

```python
def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["app"] == "guitar-lessons"

def test_rejects_other_host_names(client):   # stops web pages reaching the app through a trick domain
    assert client.get("/api/health", headers={"Host": "evil.example"}).status_code == 400

def test_changes_need_the_app_header(app):   # stops other websites sending changes
    bare = TestClient(app, base_url="http://127.0.0.1:47821")
    assert bare.post("/api/quit").status_code == 403

def test_security_headers(client):
    h = client.get("/").headers
    assert h["referrer-policy"] == "strict-origin-when-cross-origin"   # YouTube error 153 without it
    assert "frame-ancestors 'none'" in h["content-security-policy"]

def test_unknown_page_serves_app_but_unknown_api_is_404(client):
    assert "text/html" in client.get("/tuner").headers["content-type"]
    assert client.get("/api/nope").status_code == 404
```

- [ ] **Step 2: Run** `cd server && python -m pytest -v`. Expected: FAIL, `create_app` not found.
- [ ] **Step 3: Implement `create_app`.** Allowed Host values: `127.0.0.1:47821` only. Any request that isn't GET or HEAD needs `X-Guitar-App: 1`. Content security policy:

```
default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; frame-src https://www.youtube-nocookie.com https://www.youtube.com; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'
```

  `web/` holds a one-line placeholder `index.html` until Task 5. `POST /api/quit` answers 204, then stops uvicorn. `python -m guitar_lessons serve` runs the server.
- [ ] **Step 4: Run** `python -m pytest -v`. Expected: 5 passed.
- [ ] **Step 5: Add CI.** `ci.yml` runs the server tests on `ubuntu-latest` and `windows-latest` with Python 3.13, on every push.
- [ ] **Step 6: Commit** "Add local-only server".

### Task 2: Storage with safe upgrades

**Files:**
- Create: `server/guitar_lessons/db.py`; Modify: `app.py` (open the database at startup)
- Test: `server/tests/test_db.py`

**Interfaces:**
- Produces: `db.connect(data_dir: Path) -> sqlite3.Connection` (file `data.db`, WAL mode, foreign keys on, rows as `sqlite3.Row`, upgraded to the latest schema); `db.SCHEMA_VERSION: int`; `db.MIGRATIONS: list[str]`; `db.NewerDatabaseError`; `db.get_setting(conn, key: str) -> str | None`; `db.set_setting(conn, key: str, value: str | None)`; FastAPI dependency `db.get_conn`, one connection per request

- [ ] **Step 1: Write the failing tests**

```python
def test_new_database_is_current(tmp_path):
    c = db.connect(tmp_path)
    assert c.execute("PRAGMA user_version").fetchone()[0] == db.SCHEMA_VERSION
    assert c.execute("PRAGMA foreign_keys").fetchone()[0] == 1

def test_reopening_keeps_data(tmp_path):
    c = db.connect(tmp_path); db.set_setting(c, "backup_folder", "D:\\x"); c.close()
    assert db.get_setting(db.connect(tmp_path), "backup_folder") == "D:\\x"

def test_failed_upgrade_changes_nothing(tmp_path, monkeypatch):
    db.connect(tmp_path).close()
    monkeypatch.setattr(db, "MIGRATIONS", db.MIGRATIONS + ["CREATE TABLE extra(x); BROKEN SQL;"])
    with pytest.raises(sqlite3.Error): db.connect(tmp_path)
    raw = sqlite3.connect(tmp_path / "data.db")
    assert raw.execute("SELECT count(*) FROM sqlite_master WHERE name='extra'").fetchone()[0] == 0

def test_refuses_database_from_newer_app(tmp_path):
    c = db.connect(tmp_path); c.execute("PRAGMA user_version = 999"); c.close()
    with pytest.raises(db.NewerDatabaseError): db.connect(tmp_path)
```

- [ ] **Step 2: Run** `python -m pytest tests/test_db.py -v`. Expected: FAIL, no module `db`.
- [ ] **Step 3: Implement `db.py`.** Each migration runs inside one transaction together with its `user_version` change. Don't use `executescript`, because it commits early. Migration 1:

```sql
CREATE TABLE profiles(
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, avatar TEXT NOT NULL,
  is_parent INTEGER NOT NULL DEFAULT 0, left_handed INTEGER NOT NULL DEFAULT 0,
  daily_goal_min INTEGER NOT NULL DEFAULT 15, pin_hash TEXT, created_at TEXT NOT NULL);
CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT);
```

- [ ] **Step 4: Run** the same command. Expected: 4 passed.
- [ ] **Step 5: Commit** "Add storage with safe upgrades".

### Task 3: Profiles, PINs and the parent role

**Files:**
- Create: `server/guitar_lessons/{profiles,sessions}.py`, `api/profiles_api.py`; Modify: `app.py`, `__main__.py`
- Test: `server/tests/test_profiles.py`, `server/tests/test_profiles_api.py`

**Interfaces:**
- Consumes: `db.get_conn`
- Produces: `profiles.create(conn, name, avatar, is_parent=False) -> Profile`, `list_all(conn) -> list[Profile]`, `update(conn, id, **changes) -> Profile`, `delete(conn, id)`, `set_pin(conn, id, pin: str | None)`, `check_pin(conn, id, pin: str | None) -> bool`; `ProfileError(message)`; dependencies `sessions.current_profile`, `sessions.require_parent`
- Profile JSON: `{id, name, avatar, isParent, leftHanded, dailyGoalMin, hasPin}`. `pin_hash` is never sent.

| Route | Who | Does |
|---|---|---|
| `GET /api/profiles` | anyone | list |
| `POST /api/profiles` | parent, or anyone when there are none (first run, creates the parent) | `{name, avatar, pin?}` |
| `PATCH /api/profiles/{id}` | that person or a parent | any of name, avatar, leftHanded, dailyGoalMin |
| `PUT /api/profiles/{id}/pin` | that person or a parent | `{pin}` or `{pin: null}` |
| `DELETE /api/profiles/{id}` | parent | remove a person |
| `POST /api/session` | anyone | `{profileId, pin?}`, sets cookie `gl_session` (HttpOnly, SameSite=Strict) |
| `GET /api/session`, `DELETE /api/session` | anyone | who's playing; switch person |

- [ ] **Step 1: Write the failing tests** for these named cases, each with the assertion shown:

```python
test_first_profile_is_parent            # POST with no profiles -> 201, isParent is True
test_learner_cannot_add_people          # 403
test_learner_cannot_edit_someone_else   # 403
test_names_are_trimmed_and_unique       # " Sam " then "sam" -> 409 "Someone already uses that name."
test_name_length                        # "" and 31 characters -> 422; "Zoë 🎸" -> 201
test_pin_must_be_4_to_8_digits          # "12", "abcd" -> 422; "0042" -> 200 and still "0042" when checked
test_wrong_pin_refused                  # POST /api/session -> 401, no cookie
test_five_wrong_pins_wait_30_seconds    # sixth try -> 429, even with the right PIN; works after 30 s (fake clock)
test_pin_never_leaves_server            # "pin_hash" and "pinHash" absent from every profile response
test_cannot_remove_last_parent          # 409 "The app needs at least one parent profile."
test_deleting_signed_in_person          # their next request -> 401
test_daily_goal_range                   # 5 to 120 accepted; 4 and 121 -> 422
```

- [ ] **Step 2: Run** `python -m pytest tests/test_profiles*.py -v`. Expected: all FAIL.
- [ ] **Step 3: Implement.** Hash PINs with `hashlib.scrypt(n=2**14, r=8, p=1)` and a 16-byte random salt, stored as `salt$hash` in hex. Compare with `hmac.compare_digest`. Sessions are random tokens kept in memory, so a restart returns to "Who's playing?".
- [ ] **Step 4: Add the forgotten-PIN command.** `python -m guitar_lessons reset-pin "Name"` clears that person's PIN. Test: `test_reset_pin_command` asserts `hasPin` is False afterward.
- [ ] **Step 5: Run** `python -m pytest -v`. Expected: all pass.
- [ ] **Step 6: Commit** "Add profiles, PINs and parent role".

### Task 4: Backup and restore

**Files:**
- Create: `server/guitar_lessons/backup.py`, `api/backup_api.py`, `api/settings_api.py`; Modify: `app.py`, `__main__.py`
- Test: `server/tests/test_backup.py`

**Interfaces:**
- Consumes: `db.connect`, `db.get_setting`, `db.set_setting`, `sessions.require_parent`
- Produces: `backup.create(data_dir: Path, dest: Path) -> Path`; `backup.restore(data_dir: Path, file: Path) -> None`; `BackupError(message)`; `backup.run_weekly(data_dir: Path, now: datetime) -> Path | None`; `backup.suggest_folder() -> Path | None` (the `OneDrive` environment folder plus `Guitar Lessons Backups`)
- Routes, all parent only: `POST /api/backup` (downloads the file), `POST /api/restore` (uploads one), `GET` and `PATCH /api/settings` with `{backupFolder, suggestedFolder, lastBackupAt, lastBackupError}`; only `backupFolder` can be changed
- File: `guitar-lessons-YYYY-MM-DD-HHMMSS.zip` holding `manifest.json` (`{"app": "guitar-lessons", "format": 1, "schemaVersion": n, "createdAt": iso}`), `data.db` and `recordings/`

- [ ] **Step 1: Write the failing tests**

```python
test_round_trip                      # create, delete a profile, restore -> profile is back, recordings identical
test_backup_while_app_is_writing     # open write transaction -> backup opens and passes PRAGMA integrity_check
test_restore_wrong_file              # a .txt renamed .zip -> BackupError "That isn't a Guitar Lessons backup."
test_restore_damaged_file            # truncated zip -> BackupError "That backup file is damaged."; data unchanged
test_restore_from_newer_app          # schemaVersion 999 -> BackupError "Update the app first, then restore."
test_restore_rejects_unsafe_paths    # entry "../../x" -> BackupError; nothing written outside data_dir
test_restore_keeps_a_safety_copy     # data_dir/backups/before-restore-*.zip exists and restores the old data
test_restore_upgrades_older_backup   # schemaVersion 0 fixture -> user_version == SCHEMA_VERSION
test_weekly_runs_once_per_7_days     # day 0 -> file; day 6 -> None; day 7 -> file
test_weekly_keeps_newest_8           # only files matching the backup name are removed; others stay
test_weekly_missing_folder           # returns None, last_backup_error set, app still answers /api/health
test_restore_signs_everyone_out      # GET /api/session -> 401
```

- [ ] **Step 2: Run** `python -m pytest tests/test_backup.py -v`. Expected: all FAIL.
- [ ] **Step 3: Implement.** Copy the database with `sqlite3.Connection.backup`. Write to a temporary name, then rename. Restore unpacks and checks everything in a temporary folder inside `data_dir` first, holds a lock that makes other requests wait, then swaps. The weekly check runs at startup and every hour. Backups never contain API keys or sign-in tokens, because later plans keep those in a separate `secrets.json`.
- [ ] **Step 4: Add** `python -m guitar_lessons backup`, which saves to the backup folder, or to `data_dir/backups` if none is set. `update.ps1` uses it.
- [ ] **Step 5: Run** `python -m pytest -v`. Expected: all pass.
- [ ] **Step 6: Commit** "Add backup and restore".

### Task 5: The look, and "Who's playing?"

**Files:**
- Create: `web/` project, `src/api.ts`, `src/app/*`, `src/ui/*`, `src/pages/{WhosPlaying,FirstRun,Home}.tsx`, `docs/design/mockups/*`; Modify: `ci.yml`
- Test: `src/api.test.ts`, `e2e/profiles.spec.ts`

**Interfaces:**
- Consumes: Task 3 routes
- Produces: `api.get/post/patch/put/del<T>(path, body?)` (adds `X-Guitar-App`, throws `ApiError {status, message}`); `useProfile(): Profile`; theme tokens in `src/ui/theme.css`; `<Button>`, `<Card>`, `<Dialog>`, `<Field>`, `<PageTitle>`; routes `/`, `/tuner`, `/metronome`, `/chords`, `/settings`

- [ ] **Step 1: Mockups first.** Use frontend-design:frontend-design to make three still mockups in one direction: "Who's playing?", Home, and Chords. Start from the example lesson's dark navy, cream and coral. **Stop and show the owner, who shows the daughter.** Change them until she likes them, then turn the result into `theme.css` tokens.
- [ ] **Step 2: Create the project.** Vite with React and TypeScript in strict mode. `npm run build` writes to `../server/guitar_lessons/web` and empties it first. Development mode proxies `/api` to port 47821 and sets the Host header to match. Fonts come from npm packages so they're bundled.
- [ ] **Step 3: Write the failing browser test** `e2e/profiles.spec.ts`. Playwright starts the real server with a temporary `GL_DATA_DIR`.

```ts
test('first run, add a person, switch person', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
  await page.getByLabel('Your name').fill('Parent');
  await page.getByRole('button', { name: 'Create parent profile' }).click();
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.getByLabel('Name').fill('Riley');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('button', { name: 'Switch person' }).click();
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible();
  await page.getByRole('button', { name: 'Riley' }).click();
  await expect(page.getByText('Hi, Riley')).toBeVisible();
});
```

  Also `test('asks for a PIN')`: a wrong PIN shows "That PIN isn't right. Try again." and stays on the screen.
- [ ] **Step 4: Run** `npx playwright test --trace off`. Expected: FAIL.
- [ ] **Step 5: Build the screens.** First run creates the parent profile, suggests a parent PIN and says that without one anyone can change household settings, then offers to add people. Avatars are 12 code-drawn guitar-themed pictures. Home shows cards for Tuner, Metronome and Chords. Every screen works by keyboard. If the server stops, show "The app has stopped. Open it again from the desktop icon."
- [ ] **Step 6: Run** `npm test && npx playwright test --trace off`. Expected: all pass.
- [ ] **Step 7: Extend CI** with a Node 24 job: type check, unit tests, build, then `git diff --exit-code server/guitar_lessons/web`, then the browser tests.
- [ ] **Step 8: Commit** "Add profile screens and app look".

### Task 6: Settings screen

**Files:**
- Create: `src/pages/Settings.tsx`; Test: `e2e/settings.spec.ts`

**Interfaces:**
- Consumes: Task 3 and 4 routes, `useProfile`
- Produces: `leftHanded` saved on the profile, which Tasks 8 and 11 read

- [ ] **Step 1: Write the failing browser tests**

```ts
test('learner sees only their own settings')     // no "Household" heading for a learner
test('left-handed mode is saved')                // still on after reload and signing in again
test('back up, then restore')                    // download, remove Riley, restore the file -> Riley is back at "Who's playing?"
test('restore asks first')                       // dialog: "This replaces everyone's progress with the backup from <date>."
test('failed backup is shown')                   // backupFolder missing -> "The last backup didn't work. Check the folder."
test('quit stops the app')                       // Quit -> "Guitar Lessons is closed. You can close this tab."
```

- [ ] **Step 2: Run** `npx playwright test settings --trace off`. Expected: FAIL.
- [ ] **Step 3: Build it.** My settings: name, picture, left-handed, daily goal, PIN. Household (parent only): people, backup folder with the suggested OneDrive folder, Back up now, Restore, and the weekly backup's status. Quit is in the main menu for everyone. The backup folder is a text box, because a browser can't pick a folder path; the server checks that it can write there before saving.
- [ ] **Step 4: Run** again. Expected: 6 passed.
- [ ] **Step 5: Commit** "Add settings".

### Task 7: Chord facts and guitar measurements

**Files:**
- Create: `src/music/{notes,chords,geometry}.ts`; Test: `src/music/*.test.ts`

**Interfaces:**
- Produces:
  - `notes.ts`: `OPEN_MIDI: Record<StringNo, number>` = `{6:40, 5:45, 4:50, 3:55, 2:59, 1:64}`; `midiToHz(m: number): number` (A4 = 440); `noteName(m: number): string`
  - `chords.ts`: `type Finger = 1|2|3|4`; `interface Press {string: StringNo; fret: number; finger: Finger}`; `interface Chord {id: string; name: string; level: 1|2|3; press: Press[]; open: StringNo[]; muted: StringNo[]; barre?: {fret: number; from: StringNo; to: StringNo; finger: 1}; easier?: string}`; `CHORDS: Chord[]`; `chordById(id: string): Chord`; `soundingNotes(c: Chord): {string: StringNo; midi: number}[]`, thickest string first
  - `geometry.ts`: `SCALE = 64.5`, `fretX(n)`, `stringY(s, x)`, `dotPosition(p: {string, fret}): {x: number; y: number}`, in cm with the nut at 0, taken from the reference file

- [ ] **Step 1: Write the failing tests**

```ts
const PITCH_CLASSES = { Em:[4,7,11], Am:[9,0,4], C:[0,4,7], G:[7,11,2], D:[2,6,9], A:[9,1,4], E:[4,8,11],
  Dm:[2,5,9], Fmaj7:[5,9,0,4], Cadd9:[0,4,7,2], Dsus4:[2,7,9], Dsus2:[2,4,9], A7:[9,1,4,7], E7:[4,8,11,2],
  D7:[2,6,9,0], G7:[7,11,2,5], C7:[0,4,7,10], B7:[11,3,6,9], Bm7:[11,2,6,9], F:[5,9,0], Bm:[11,2,6] };
// every chord: its sounding notes use only these notes, and include the first, second and (for four-note chords) last one listed
// every chord: each of the 6 strings is in exactly one of pressed, open or muted (barre strings count as pressed)
// every chord: no finger is on two strings unless it's the barre finger
// lowest sounding note equals the chord's root for Em Am C G D A E
expect(midiToHz(40)).toBeCloseTo(82.41, 2);
expect(dotPosition({string: 6, fret: 3}).x).toBeCloseTo(fretX(3) + 0.92, 5);
```

- [ ] **Step 2: Run** `npm test -- music`. Expected: FAIL.
- [ ] **Step 3: Enter the chords.** Frets and fingers are written from string 6 to string 1; `x` is muted.

| Level | Chord: frets / fingers |
|---|---|
| 1 | Em 022000/023000 · Am x02210/002310 · C x32010/032010 · G 320003/210003 · D xx0232/000132 · A x02220/001230 · E 022100/023100 |
| 2 | Dm xx0231/000231 · Fmaj7 xx3210/003210 · Cadd9 x32033/021034 · Dsus4 xx0233/000134 · Dsus2 xx0230/000130 · A7 x02020/002030 · E7 020100/020100 · D7 xx0212/000213 · G7 320001/320001 · C7 x32310/032410 · B7 x21202/021304 · Bm7 x20202/010203 |
| 3 | F 133211/134211 (barre fret 1, strings 6 to 1, easier: Fmaj7) · Bm x24432/013421 (barre fret 2, strings 5 to 1, easier: Bm7) |

- [ ] **Step 4: Run** again. Expected: all pass.
- [ ] **Step 5: Commit** "Add chord data".

### Task 8: Chord diagram and moving dots on the 3D neck

**Files:**
- Create: `src/neck/{dots.ts,ChordDiagram.tsx,Neck3D.tsx,guitarModel.ts}`; Test: `src/neck/dots.test.ts`, `ChordDiagram.test.tsx`, `e2e/neck.spec.ts`

**Interfaces:**
- Consumes: `Chord`, `dotPosition`, `leftHanded`
- Produces:
  - `dots.ts`: `interface Dot {finger: Finger; x: number; y: number; lift: number; visible: boolean}` (`lift` 0 pressing, 1 lifted); `chordDots(c: Chord): Dot[]`; `tweenDots(from: Dot[], to: Dot[], u: number): Dot[]` (`u` 0 to 1)
  - `<ChordDiagram chord leftHanded activeFinger?>`
  - `<Neck3D chord leftHanded view={'front'|'player'|'angled'} ringing?: StringNo[]>`, which slides the dots whenever `chord` changes

- [ ] **Step 1: Write the failing tests**

```ts
// for every chord: chordDots matches press exactly by finger, x and y, and lift is 0
// for every ordered pair of level 1 chords: tweenDots at u=0 equals from, at u=1 equals to
// at u=0.5 a finger that changes place has lift > 0.5; a finger that stays put has lift 0
// a finger used only by the second chord fades in at its target, never sliding from (0,0)
// ChordDiagram: G shows 3 numbered dots and 3 open circles; D shows 2 crosses
// ChordDiagram leftHanded: string 6 is drawn on the right, and the numbers are not mirrored
```

- [ ] **Step 2: Run** `npm test -- neck`. Expected: FAIL.
- [ ] **Step 3: Implement.** Move the guitar, strings, lights and three camera views over from the reference file, splitting the guitar into `guitarModel.ts`. Dots are sprites 1.3 cm wide drawn on top of the strings. A barre is one rounded bar across its strings, labeled 1. In left-handed mode, mirror positions, not textures, so numbers and wound strings stay right. Pause drawing when the tab is hidden or nothing moves. Free the 3D memory when the page closes. If WebGL is missing or lost, show `ChordDiagram` large instead. Respect "reduce motion" by switching without sliding.
- [ ] **Step 4: Write the browser test** `e2e/neck.spec.ts`: for each level 1 chord in both hand modes, compare each dot's place on screen (from a `window.__neck.screenDots()` hook present only in test builds) with the fret and string spacing, within 3 px. Also block WebGL and expect the 2D diagram.
- [ ] **Step 5: Run** `npm test && npx playwright test neck --trace off`. Expected: all pass.
- [ ] **Step 6: Look at it.** Screenshot all 7 level 1 chords from all three views in both hand modes, and check each against the table in Task 7.
- [ ] **Step 7: Commit** "Add chord diagram and moving dots".

### Task 9: Guitar sound and metronome

**Files:**
- Create: `src/audio/{context,sampler,metronome,timerWorker}.ts`, `src/pages/Metronome.tsx`, `web/public/samples/*.mp3`, `web/scripts/fetch-samples.mjs`, `THIRD_PARTY.md`; Test: `src/audio/{sampler,metronome}.test.ts`, `e2e/metronome.spec.ts`

**Interfaces:**
- Consumes: `soundingNotes`
- Produces: `getAudio(): AudioContext` (resumed on the first click); `playNote(midi, when?, gain?)`; `strum(c: Chord, opts?: {direction?: 'down'|'up'; when?: number; spread?: number}): void`; `class Metronome {start(bpm, beatsPerBar); stop(); setBpm(n); onBeat(cb: (beat: number, time: number) => void)}`; `beatTimes(startTime, bpm, beatsPerBar, count): {time: number; accent: boolean}[]`

- [ ] **Step 1: Bundle the sounds.** Download every third half-step from E2 (40) to E5 (76) from `https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/acoustic_guitar_steel-mp3/<note>.mp3` (flats, such as `Bb2`). That's 13 files of about 20 KB. License: Creative Commons Attribution 3.0. Credit FluidR3 GM and midi-js-soundfonts in `THIRD_PARTY.md` and on an About screen linked from Settings.
- [ ] **Step 2: Write the failing tests**

```ts
// nearestSample(midi) is never more than 1 half-step away for 40..76, and playbackRate = 2 ** (diff / 12)
// strum(G) plays 6 notes from string 6 to 1 on a downstroke and reversed on an upstroke; strum(D) plays 4
// beatTimes(0, 120, 4, 5) -> times 0, .5, 1, 1.5, 2; accents true, false, false, false, true
// setBpm while running keeps the current beat number and doesn't double or skip a click
// bpm is limited to 40..208 and beatsPerBar to 1..12
```

- [ ] **Step 3: Run** `npm test -- audio`. Expected: FAIL.
- [ ] **Step 4: Implement.** Schedule clicks 100 ms ahead on the audio clock. A Web Worker timer wakes it every 25 ms, because browsers slow timers in background tabs. Defaults: 80 bpm, 4 beats, first beat accented.
- [ ] **Step 5: Build the Metronome page:** large tempo number, slider, minus and plus, tap tempo (average of the last 4 taps, restarting after a 2-second gap), beats per bar, beat lights, and space bar to start and stop. `e2e/metronome.spec.ts` starts it at 120, waits 5 seconds and expects 10 or 11 beats.
- [ ] **Step 6: Run** `npm test && npx playwright test metronome --trace off`. Expected: all pass.
- [ ] **Step 7: Commit** "Add guitar sound and metronome".

### Task 10: Tuner

**Files:**
- Create: `src/audio/{pitch,mic,tuning}.ts`, `src/pages/Tuner.tsx`; Test: `src/audio/{pitch,mic,tuning}.test.ts`, `e2e/tuner.spec.ts`

**Interfaces:**
- Produces:
  - `detectPitch(samples: Float32Array, sampleRate: number): {hz: number; clarity: number} | null`, which Plan 2 reuses
  - `openMic(): Promise<MicStream>`; `MicError {kind: 'none'|'blocked'|'busy'}`
  - `readTuning(hz: number, capo: number, lock?: StringNo): {string: StringNo; note: string; cents: number}`

- [ ] **Step 1: Write the failing tests**

```ts
// detectPitch: plucked-style tones (8 harmonics) for all 6 open strings at 44100 and 48000 Hz -> within 2 cents
// low E whose 2nd harmonic is 3x louder than its 1st -> still 82.41 Hz, not 164.8
// silence, white noise and a tone at -70 dB -> null
// readTuning(82.41, 0) -> string 6, "E", 0 cents; readTuning(80, 0) -> string 6, about -51 cents
// readTuning(midiToHz(42), 2) -> string 6, "F#", 0 cents   (capo on fret 2)
// readTuning(100, 0, 6) stays on string 6 when locked
// openMic: NotFoundError -> 'none'; NotAllowedError -> 'blocked'; NotReadableError -> 'busy'
```

- [ ] **Step 2: Run** `npm test -- audio`. Expected: FAIL.
- [ ] **Step 3: Implement `detectPitch`** with the YIN method on 4096 samples: threshold 0.12, search range 60 to 700 Hz, parabolic interpolation, and `null` below -55 dB. Ask for the microphone with echo cancellation, noise suppression and automatic gain **off**, because they distort guitar sound.
- [ ] **Step 4: Build the Tuner page.** Six string buttons with "Auto", a large note name, a needle from -50 to +50 cents, and the words "Too low, tighten", "Too high, loosen" or "In tune". In tune means within 5 cents for half a second, and it's shown by words and shape as well as color. Smooth with the median of the last 5 readings. A capo selector covers frets 0 to 7. Tapping a string plays its note. Stop the microphone on leaving the page. Messages:
  - none: "No microphone found. Plug in a USB mic or webcam, then try again."
  - blocked: "The microphone is blocked. In Windows, open Settings, then Privacy & security, then Microphone, and let desktop apps use it. Then allow it in the browser's address bar."
  - busy: "Another app is using the microphone. Close it, then try again."
- [ ] **Step 5: Write `e2e/tuner.spec.ts`** using Chromium's fake microphone flags with a generated 110 Hz recording: expect "A" and "In tune". Then deny permission and expect the blocked message.
- [ ] **Step 6: Run** `npm test && npx playwright test tuner --trace off`. Expected: all pass.
- [ ] **Step 7: Commit** "Add tuner".

### Task 11: Chord library with real-player clips

**Files:**
- Create: `src/clips/{clips.json,clips.ts,ClipPlayer.tsx}`, `src/pages/Chords.tsx`, `web/scripts/check-clips.mjs`; Test: `src/clips/clips.test.ts`, `e2e/chords.spec.ts`

**Interfaces:**
- Consumes: `CHORDS`, `<ChordDiagram>`, `<Neck3D>`, `strum`
- Produces: `interface Clip {id: string; shows: string[]; youtubeId: string; start: number; end?: number; approved: boolean}`, `clipsFor(chordId: string): Clip[]` (approved only, in order of preference), `<ClipPlayer clips={Clip[]} leftHanded>`

- [ ] **Step 1: Write the failing tests**

```ts
// clipsFor never returns an unapproved clip; returns [] for chords with none
// every clip's `shows` names a real chord id
// ClipPlayer: error 100, 101, 150 or 153 on the first clip loads the second
// ClipPlayer: no clips left -> "This clip isn't available right now. The dots show the same chord."
// ClipPlayer offline or script blocked for 8 s -> the same message, and nothing else on the page changes
// ClipPlayer repeats from start when it reaches end; speeds offered are 0.5, 0.75 and 1
```

- [ ] **Step 2: Run** `npm test -- clips`. Expected: FAIL.
- [ ] **Step 3: Implement** with the YouTube IFrame Player API and host `https://www.youtube-nocookie.com`. Load YouTube only after "Watch a real hand" is clicked. Left-handed mode offers "Flip the video", a CSS mirror that keeps YouTube's controls usable by turning them off while flipped and showing the app's own play button.
- [ ] **Step 4: Enter the candidate clips,** all with `approved: false`. They were found by title and haven't been watched.

| Chords | Candidate, then backup |
|---|---|
| G, C, D | `VmlPWtmC1u4`, `_M90uZjB_Pk` |
| Em | `jbwZsPkHgrc`, `hiBMkrOd03w` |
| Am | `qBr2cChakq8`, `hiBMkrOd03w` |
| A | `n-hZ7z5oSWk`, `KEGWYZtMEE4` |
| E | `mHxDRN3dXCU`, `n1R2giaMouE` |

- [ ] **Step 5: The owner checks the clips.** For each, ask: Can you see the fretting hand clearly? Do the fingers match the app's dots? Which seconds should it start and stop at? Set `approved`, `start` and `end` from the answers. A chord with no approved clip hides the clip panel, so this doesn't hold up the build.
- [ ] **Step 6: Build the Chords page.** A list grouped "First chords", "Next chords" and "Barre chords"; the 3D neck and diagram; Hear it, and Hear each string; which strings to strum in words; the easier version where there is one; the clip panel; and a "Change to…" picker that slides the dots to a second chord and back, at half, three-quarter or full speed. `e2e/chords.spec.ts` opens each of the 21 chords, checks the title and diagram label, changes G to C, and repeats with the network off.
- [ ] **Step 7: Add `npm run check-clips`,** which asks YouTube's oEmbed address about each clip and lists any that are missing or can't be embedded. It's run by hand from a computer that can reach YouTube.
- [ ] **Step 8: Run** `npm test && npx playwright test chords --trace off`. Expected: all pass.
- [ ] **Step 9: Commit** "Add chord library with clips".

### Task 12: Desktop icon, installer and updates

**Files:**
- Create: `server/guitar_lessons/launch.py`, `windows/{install,update,make-shortcuts}.ps1`, `windows/icon.ico`, `docs/owner-checklist-plan-1.md`; Modify: `ci.yml`, `README.md`
- Test: `server/tests/test_launch.py`, a Windows job in `ci.yml`

**Interfaces:**
- Consumes: `GET /api/health`, `POST /api/quit`, `python -m guitar_lessons backup`
- Produces: `launch.main() -> int`; `launch.server_state() -> Literal["ours", "free", "other"]`

- [ ] **Step 1: Write the failing tests**

```python
test_starts_server_then_opens_browser      # "free" -> process started, browser opened once health answers
test_already_running_only_opens_browser    # "ours" -> no new process
test_two_clicks_at_once                    # two launchers together -> exactly one server, two browser opens
test_port_used_by_another_program          # "other" -> message box text "Another program is using the app's address (port 47821). Restart the computer and try again."
test_server_fails_to_start                 # no health within 20 s -> message names data\logs\app.log
```

- [ ] **Step 2: Run** `python -m pytest tests/test_launch.py -v`. Expected: FAIL.
- [ ] **Step 3: Implement `launch.py`.** Run with `pythonw.exe` so no console appears. Start the server as a separate process with `CREATE_NO_WINDOW`. The port itself decides between two launchers: the one that can't bind waits for the other's health answer. Logs go to `data\logs\app.log`, up to 1 MB with 3 kept.
- [ ] **Step 4: Write `install.ps1`.** It installs `Python.Python.3.13` and `Git.Git` with `winget` for the current user if they're missing, copies the repo to `%LOCALAPPDATA%\GuitarLessons\app`, creates `.venv`, installs the server, and makes Desktop and Start menu shortcuts named "Guitar Lessons". The repo is private, so Git opens a GitHub sign-in window the first time. Running it again repairs the install and never touches `data\`.
- [ ] **Step 5: Write `update.ps1`,** with a Start menu shortcut "Update Guitar Lessons". In order: back up, quit the app, `git pull --ff-only`, reinstall the server, start the app. If any step fails, it goes back to the previous version and says so in plain words.
- [ ] **Step 6: Make the icon** with logo-design:logo-design: a guitar pick or headstock, no hand, readable at 16 px. Show the owner before using it.
- [ ] **Step 7: Add the Windows CI job** on `windows-latest`: run `install.ps1 -Source <checkout> -SkipWinget`, start the app from the shortcut's target, expect health, start it again and expect one server process, quit, run `install.ps1` again, and expect a file placed in `data\` to still be there.
- [ ] **Step 8: Write the owner checklist** for the home PC:
  - Install, then open from the icon. No black window appears.
  - Create a parent profile and one for the learner.
  - Tune all six strings, and compare with a phone tuner app. Before there's a guitar, play test tones from a phone.
  - Play each first chord's sound.
  - Watch two clips.
  - Back up, restore, and restart the computer.
- [ ] **Step 9: Run** all server, unit and browser tests, and check that the Windows job is green.
- [ ] **Step 10: Commit** "Add desktop icon, installer and updates".

---

## Before calling Plan 1 finished

- [ ] superpowers:requesting-code-review on the whole branch, then security-review on the server, PINs, backup and installer
- [ ] design:accessibility-review and design:design-critique on every screen
- [ ] The owner completes `docs/owner-checklist-plan-1.md` on the home PC
- [ ] A short, informal try-out with the learner; what she says goes into Plans 2 and 3
