# Guitar Lessons App: Design

Date: 2026-12-12
Status: Awaiting owner approval

## 1. Intent and why

A private guitar teacher app for one learner: the owner's teenage daughter. She is starting from zero: she has never played, and she doesn't own a guitar yet. Her favorite musician is Zach Bryan, and her goal is to play his songs.

The app *is* the teacher. It does not connect students to a human instructor. It takes her from her first time holding a guitar to playing songs she loves, and eventually to advanced playing. It should keep her coming back because she wants to, not because she's told to.

**What success looks like:** she sits down and plays a Zach Bryan song she loves from start to finish, and she keeps practicing over months.

The owner wants it to match the features of the popular paid apps (Yousician, Fender Play, Simply Guitar, Guitar Tricks), while staying free and private.

## 2. Decisions the owner made

These came from the owner and are fixed:

- **The app is the teacher.** It's for self-guided learning, with no human instructor in the loop.
- **Built for their daughter.** She's a teenage beginner and a Zach Bryan fan.
- **Free.** No paywall, subscriptions or premium tiers.
- **Private, at home only.** It is not published to any app store and not available to the public.
- **Spotify Premium integration is required.** The household has Spotify Premium.
- **She picks the songs she wants to learn**, and the app breaks each song down into its parts.
- **All three ways of getting a song breakdown are offered** (section 6.3): AI draft, typed in by hand, and analysis of an MP3 file.
- **Mainly used on a desktop computer running Windows.**
- **Build approach B** (section 4): a web app that runs on the home computer.
- **Match the features of the popular paid apps** where a free, private app can. Section 6 says how each feature is covered.

## 3. Goals, non-goals and anti-goals

### Goals
- Take a complete beginner to playing real songs she chose, then onward to intermediate and advanced skills.
- Listen to her play through the microphone and tell her whether she got it right.
- Let her pick any song on Spotify and get a usable breakdown: capo, chords, strumming pattern, and parts (intro, verse, chorus, bridge).
- Include the practice tools and motivation features that paid apps have.
- Cost nothing to run, apart from optional AI charges of a few cents per song and any MP3s the family chooses to buy.

### Non-goals
- Any public release, app store listing or accounts for people outside the household.
- A built-in library of licensed songs. Songs come from her own choices (section 6.3).
- Filmed video lessons. Animated diagrams and embedded free YouTube lessons take their place.
- Leaderboards, community features or competing with other players.
- Other instruments (bass, ukulele, piano, singing).
- Phone or tablet versions. The desktop browser is the target.
- Lyrics. The app does not store, fetch or generate lyrics (section 9).

### Anti-goals: this fails if...
- **It feels like homework or like a kids' app.** She's a teenager. It should feel like a modern music app.
- **It needs a parent to start it or to fix something every day.**
- **The lessons break when Spotify changes its rules.** Spotify tightened its developer rules in November 2024 and again in February 2026. Lessons, drills and the tuner must work with no Spotify connection at all.
- **AI-written chords are shown as fact.** An AI breakdown stays marked as an unchecked draft until someone confirms it.
- **She loses her progress** because the computer had a problem and there was no backup.

## 4. Approaches considered

| | Approach | Trade-offs | Verdict |
|---|---|---|---|
| A | A private website on free hosting, opened from a bookmark | Nothing to install, and it works on any home computer. But it's on the internet behind a password and depends on free hosting tiers. Free hosting also can't run the heavy software that analyzes MP3s, so MP3 breakdowns would happen in the browser: less accurate, with no verse and chorus labels. | Not chosen |
| **B** | **A web app that runs on the home computer.** She uses it in a web browser, and an icon starts it. | It's fully private, and the MP3 analysis can use the best free tools, which find chords, beats and labeled parts. It needs a one-time setup, works only on that computer, and progress stays on that computer, which is why a backup is built in. | **Chosen by the owner** |
| C | A downloadable desktop program | Playing full Spotify songs inside a desktop program framework is much harder than in a browser, because the browser's protected-content support isn't included by default. It's also more work to build and update, with no benefit for this use. | Ruled out |

For song breakdowns, the owner was offered AI drafts, hand entry and MP3 analysis, with AI drafts recommended. **The owner chose all three.**

## 5. Constraints

### Spotify (as of December 2026)
- **Development Mode** fits a private app. The developer app's owner needs an active Premium account, and the app may have at most **5 authorized users**. Each user must be added in the Spotify Developer Dashboard.
- **Full song playback** comes from the Spotify **Web Playback SDK** in the browser. The person signed in must be on Premium; the "mobile-only" Premium plans don't count.
- **The app can** play, pause, seek and read the current playback position. That's enough to repeat a section by jumping back to its start.
- **The app cannot** change speed or pitch (Spotify forbids altering its content), and it cannot get the song's audio.
- **No audio analysis from Spotify.** New apps no longer get tempo, key, beat or section data. The app must not analyze Spotify's audio, including through the microphone. See the listening rules in section 6.2.
- **Redirect URI:** Spotify requires loopback redirect URIs to use the IP literal, for example `http://127.0.0.1:<port>/callback`, not `localhost`.
- **The rules keep changing.** Keep all Spotify code behind one module, so the rest of the app works without it. Before building, check every Spotify endpoint the app uses, such as search, playlists, liked songs and playback control, against the list of endpoints still allowed in Development Mode (Spotify's February 2026 migration guide).

### The home computer
- **Operating system: Windows.** The launcher, setup and file locations are Windows-specific. No Mac or Linux support is needed.
- **Windows microphone privacy:** Windows must be set to let apps and the browser use the microphone. The first-run check detects a blocked microphone and explains how to turn it on.
- **A microphone is required** for the tuner and the listening feedback. Many desktops don't have one, so a webcam mic or a USB mic is needed.
- **Recommended browser:** Edge, which comes with Windows, or Chrome. Microphone access works on `http://127.0.0.1` because browsers treat loopback addresses as secure.
- **Internet** is needed for Spotify, AI breakdowns and YouTube lessons. Lessons, drills, the tuner, the metronome and saved songs must work offline.

### AI breakdowns
- These need an Anthropic API account, which is separate from any Claude chat subscription, with a small prepaid balance. The key is stored only on the home computer and never sent to the browser.
- Estimated cost is about 5–10 cents per song, paid once per song.

### Copyright
- No copyrighted songs, tabs or lyrics are bundled with the app.
- MP3s are files the family owns, stored only on that computer.

## 6. What the app does

### 6.1 Learning path (the course)

The course is a structured, step-by-step path with country and folk flavor first. It's split into stages, and each stage is a set of short lessons. Each lesson has:

- a goal ("Play G to C cleanly 20 times in a minute")
- a short explanation with an **animated fretboard and finger diagram**
- an optional **embedded free YouTube lesson**, hand-picked, using YouTube's official embedded player
- a **practice exercise with listening feedback**, and a clear pass mark
- links to songs in her list that use this skill

**Outline** (the builder drafts the full lesson text, and the owner can review it):

- **Stage 0, Before your first note:** parts of the guitar, how to hold it and sit, tuning with the app's tuner, string names, how to hold a pick, how a capo works, and how to read chord diagrams.
- **Stage 1, Beginner:** the first open chords (Em, Am, C, G, D, then A and E), switching between chords (timed one-minute change drills), basic strumming (all downstrums, then D-DU-UDU and other common patterns), keeping time with a metronome, and the first full song.
- **Stage 2, Getting comfortable:** more chords (Cadd9, Dsus, an easy F), smooth changes at tempo, more strumming patterns, using a capo to play in different keys, simple fingerpicking, and basic Travis picking.
- **Stage 3, Intermediate:** barre chords, hammer-ons and pull-offs, riffs and intros, basic theory (keys, the I–IV–V pattern, why a capo changes the key) and ear training.
- **Stage 4, Advanced:** the pentatonic scale and soloing, improvising over backing tracks, alternate tunings, and advanced fingerstyle.

Lessons are stored as **data files** (for example Markdown plus JSON), so new lessons can be added without code changes.

### 6.2 Listening feedback (the microphone)

This is the feature paid apps are best known for, and the hardest part to build. It all runs in the browser using the Web Audio API.

- **Single notes:** pitch detection (a YIN or MPM-style algorithm) checks whether she played the right note, in tune and on time.
- **Chords:** the app knows which chord she *should* be playing, so it **checks that chord** rather than trying to recognize any chord. It compares the notes it hears with the notes the chord should have. It should be forgiving: it reports "sounds right", or names the string that sounds wrong or muffled where it can tell.
- **Rhythm:** detecting each strum gives its timing, which the app compares with the beat to score strumming exercises.
- **Latency calibration:** a one-time "play along with the clicks" step measures the delay of her microphone and speakers.
- **Spotify rule:** the app never analyzes Spotify's audio. While a Spotify song is playing, scoring is **off** unless she switches on "I'm wearing headphones", so the microphone hears only her guitar.

### 6.3 Songs

**Picking a song.** She signs in to Spotify once. She can search Spotify or browse her playlists and liked songs, then add a song to **My Songs**. A song in My Songs can have a Spotify track, an MP3, or both. To attach an MP3, she picks the song first and then adds the file. A song added from an MP3 alone works too.

**Getting the breakdown.** There are three options, and all three produce the same song format:

1. **Ask the AI.** The app sends the song title and artist to Claude (Anthropic API, model `claude-opus-5-5`) and asks for structured JSON: key, capo, tuning, tempo, strumming patterns, and each part with its chords. It also asks for a beginner version that replaces hard chords with easier ones, and an honest confidence note. If the AI doesn't know the song well, it must say so rather than invent chords. Lyrics are never requested. The result is marked **"AI draft – not checked yet"** until she or a parent confirms it. A running total of AI spending is shown in settings.
2. **Type it in.** An edit screen for entering parts and chords by hand, for example copied from a chord website. This same screen is used to fix the other two options.
3. **Analyze an MP3.** She chooses an MP3 the family owns. A background job on the computer finds the beats, tempo, chords and labeled parts (intro, verse, chorus, bridge, outro) using free, open-source music analysis tools. It takes a few minutes per song and shows a progress bar. Automatic chord detection gets most chords right but not all, so the result is also marked as a draft.

**Lining a breakdown up with the recording.** For Spotify songs, a **tap-along** step plays the song while she presses the space bar at the start of each part. The app records the playback position at each tap. She can nudge the times afterward. MP3 analysis gives times automatically, plus an offset control in case the MP3 and Spotify versions start at slightly different points.

**The song screen** (rough layout):

```
 Song title — Artist              Capo 2 · Strum: D  D U  U D U
 [▶ Play]  [⟲ Repeat this part]  [Beginner version ⇄ Full version]

 Intro    G   Em   C   D        ✓ learned
 Verse    G   Em   C   D        ← practicing now
 Chorus   C   G    D   Em       new chord: Em → go to lesson
 Bridge   Am  C    G   D
```

- During playback, the current part and chord are highlighted.
- Any chord she hasn't learned yet links to its lesson.
- **Practice options per part:** play the real recording (Spotify) and repeat a part; play along with the app's own **backing track** at any speed; or, for MP3 songs, **slow the real recording down** without changing pitch. That's allowed because it's the family's own file, not Spotify's.

### 6.4 Play-along mode (game-style)

Chords or notes scroll toward a "now" line in time with a backing track or an MP3. She plays along, and the listening feedback scores her: hits, misses and a streak counter. It works with the app's own backing tracks and with MP3 songs. With Spotify songs it shows the moving chord chart, scored only in headphones mode (section 6.2).

### 6.5 Practice tools
- **Tuner:** standard tuning, and it knows when a capo is on.
- **Metronome** with adjustable tempo, beats per bar and accented first beats.
- **Chord library:** finger diagrams with a sound sample for each chord, plus beginner alternatives.
- **Chord-switching trainer:** pick two chords and count clean changes in a minute, with listening feedback.
- **Strumming trainer:** shows a pattern, plays it at a set tempo and scores her timing.
- **Backing tracks:** the app plays any chord progression at any tempo using realistic guitar sounds.
- **Repeat a section and slow it down:** repeat works everywhere. Slowing down works for the app's own sounds and for MP3s, not for Spotify.
- **Recorder:** record herself, play it back and keep it on the computer.

### 6.6 Motivation and progress
- A daily practice goal in minutes, and practice streaks.
- Points and badges for finishing lessons, mastering chords and learning songs.
- A progress map of the course, with "next up" always clear on the home screen.
- A chord counts as **learned** once she passes its lesson or drill with listening feedback. The song screen uses this to mark chords as learned or new.
- A practice log and charts of minutes per week, chords mastered and songs learned.
- Reminders as desktop notifications while the app is open. Anything beyond that is out of scope.

### 6.7 Settings and profile
- One learner profile. The data model allows more later, for example a sibling (Spotify's limit is 5 users).
- **A left-handed mode** that mirrors all diagrams.
- Microphone choice and latency calibration.
- Spotify connection status, with sign in and sign out.
- The AI key, set up once by a parent.

### 6.8 Backup
- **A one-click backup** saves everything to a single file: progress, songs, breakdowns and recordings. MP3s are optional because of their size.
- **Restore** from that file.
- **An automatic weekly backup** to a folder the parent picks. The default suggestion is a OneDrive folder, since Windows usually syncs it to the cloud.

## 7. How it's built (approach B)

These are the builder-level calls made so far. The builder may refine them.

- **Runs on the home computer.** A small local server serves the app and its data at `http://127.0.0.1:<port>`. A Windows desktop and Start menu shortcut starts the server in the background, with no console window, and opens the browser. A "Quit" control in the app, or a tray icon (builder's call), stops it.
- **Front end:** TypeScript and React in the browser. It handles the Spotify Web Playback SDK, the microphone and audio analysis (Web Audio API and AudioWorklet), backing-track sounds and the animated diagrams.
- **Server:** Python, because the best free music-analysis tools are in Python. It handles saved data, the MP3 analysis jobs, AI requests (which keep the API key off the browser) and backups.
- **Spotify sign-in:** Authorization Code with PKCE, with the redirect going to the loopback IP.
- **Storage:** a SQLite database plus a folder for MP3s and recordings, both under `%LOCALAPPDATA%\GuitarLessons`.
- **Offline-first:** everything except Spotify, AI and YouTube works without internet.
- **Updates:** the code lives in this GitHub repo. An "update" script pulls the latest version and restarts the app.
- **Setup:** a one-time PowerShell install script sets up Python (for example through `winget`), the dependencies and the shortcuts. The front end ships already built, so the home PC doesn't need JavaScript build tools. A first-run screen walks a parent through the Spotify developer app, the AI key and the microphone check.
- **Windows check for MP3 analysis:** some popular music-analysis libraries are built for Linux and Mac first and can be hard to install on Windows. Choose tools that install cleanly on Windows, and prove it on Windows early in Stage 2. If none does, running the analysis inside WSL is the fallback.

## 8. Build stages

She can use each stage as soon as it's finished. This order is the builder's call, and the owner can reorder it.

1. **Stage 1, Her first months:**
   - setup and the desktop icon
   - profile and backup
   - tuner, metronome and chord library
   - course stages 0 and 1
   - listening feedback (notes, expected-chord checks and strum timing)
   - the chord-switching and strumming trainers
   - Spotify sign-in, song picker, playback and repeating a part
   - song breakdowns by **AI** and **typed in**, plus tap-along timing
   - basic streaks and a daily goal
2. **Stage 2:**
   - song breakdowns from **MP3 analysis**, plus slowing MP3s down
   - play-along game mode with scoring
   - backing tracks
   - recorder
   - full badges and progress charts
3. **Stage 3:** course stages 2 and 3 (fingerpicking, barre chords, riffs, theory, ear training).
4. **Stage 4:** course stage 4 (scales, soloing, improvising, alternate tunings, advanced fingerstyle).

## 9. Calls made by the designer (not discussed with the owner)

These are proposals the owner can overturn:

- **Substitutes for paid-app features:** animated diagrams plus embedded free YouTube lessons in place of filmed videos, and My Songs plus Spotify in place of a licensed song library. The owner didn't object when these were raised.
- **Build order** as listed in section 8. All three breakdown methods are kept, but MP3 analysis comes in Stage 2 because it's the heaviest to build.
- **No lyrics.** Chords are timed to parts of the song, and she follows along with the recording. Spotify's own app can show lyrics if she wants them.
- **AI model:** `claude-opus-5-5`. If the AI doesn't know the song, it must say so rather than guess.
- **Scoring during Spotify playback** happens only in headphones mode.
- **One learner profile**, with room for more later.
- **She does the day-to-day work herself**, including adding songs and fixing chords, so the edit screen must be easy enough for her. A parent handles only the one-time setup.
- **Look and feel:** a modern, dark, music-app style, not a kids' game. Recommendation: show her mockups before the screens are built, since she's the one who'll use it.
- **An acoustic guitar with a capo** is assumed throughout. An electric guitar also works.

## 10. Left to the builder

- Exact libraries: pitch detection, chord-check approach, MP3 chord and structure analysis, time-stretching, guitar sounds and charting.
- Exact visual design, within the look-and-feel direction above.
- The full lesson text and the specific YouTube lessons, checked to embed and play.
- Thresholds for "sounds right" in listening feedback, tuned by testing with a real acoustic guitar.
- The database layout and the backup file format.
- Whether the AI may look the song up on the web to improve accuracy. That would add about a cent per lookup.

## 11. Questions put to the owner

- **Windows or Mac?** Windows (answered).
- **Is there a date to aim for**, such as the day her guitar arrives? Not answered. **Default:** no deadline, and the build follows the stages in section 8. If a date comes up, Stage 1 gets trimmed to tuning, first chords, chord-switching drills and one song.
- **Which Spotify account will she sign in with?** Not answered. **Default:** the app works with either her own account or a parent's. Setup notes that the account she signs in with must be Premium (a Family plan member counts), and that whoever registers the Spotify developer app also needs Premium.
