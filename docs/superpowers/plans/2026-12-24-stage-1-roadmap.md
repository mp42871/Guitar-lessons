# Stage 1 Roadmap: Her First Months

Spec: `docs/superpowers/specs/2026-12-12-guitar-lessons-app-design.md`, section 8, Stage 1.

Stage 1 holds four separate systems, so it's split into four plans. Each one ends with something that works on the home PC.

| Plan | What she can do when it's finished | Stage 1 items it covers |
|---|---|---|
| **1. First usable app** (`2026-12-24-stage-1-plan-1-first-usable-app.md`) | Open the app from a desktop icon, pick her profile, tune her guitar, use the metronome, and look up chords with moving dots, sound and real-player clips | Setup and desktop icon; profiles, parent profile, backup; tuner, metronome, chord library |
| **2. Listening and trainers** | Play a note, chord or strum and be told if it was right; practice chord changes and strumming with scoring | Listening feedback (notes, expected-chord checks, strum timing); microphone choice and latency calibration; chord-switching and strumming trainers |
| **3. Lessons that follow her progress** | Follow Levels 0 and 1, with a daily session that adjusts to her | Skill map, lessons, narration, illustrations, animations and clips; mastery engine, automatic tempo, daily session, spaced review; streaks, daily goal, practice log, reminders |
| **4. Her songs** | Pick a Spotify song, get its parts and chords, and practice each part | Spotify sign-in, picker, playback and repeating a part; breakdowns by AI and typed in; tap-along timing; song readiness; headphones rule for scoring |

**Order.** Plans 2 and 4 each need Plan 1. Plan 3 needs Plan 2, because mastery is measured by listening. Plan 4's song readiness needs Plan 3.

**Plans 2 to 4 are written when their turn comes.** Each depends on what the one before it teaches us: how well the home microphone hears, what she thinks of the look, and which Spotify rules apply that month.

**Checks to make at the start of a later plan:**
- Plan 2: test chord checking on open acoustic-guitar recordings before building any screens. This is the riskiest part of Stage 1.
- Plan 3: the owner checks every clip for Levels 0 and 1.
- Plan 4: check each Spotify endpoint against the current Development Mode rules, and check the current Claude model and price.

**If a guitar arrives soon,** trim Stage 1 as the spec says: Plan 1, then chord-switching drills, first-chord lessons and one song.
