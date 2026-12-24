# Guitar Lessons App: Design

Date: 2026-12-12
Status: Awaiting owner approval

## 1. Intent and why

A private guitar teacher app for the household. It's built first and foremost for the owner's teenage daughter, who is starting from zero: she has never played, and she doesn't own a guitar yet. Her favorite musician is Zach Bryan, and her goal is to play his songs. Other people in the household can have their own profiles. Everyone who will use it is starting as a beginner.

The app *is* the teacher. It does not connect students to a human instructor. It takes each learner from their first time holding a guitar to playing songs they love, and on to advanced playing. As they master each skill, it moves them on naturally. It should keep her coming back because she wants to, not because she's told to.

**What success looks like:** she sits down and plays a Zach Bryan song she loves from start to finish, and she keeps practicing over months.

The owner wants it to match the features of the popular paid apps (Yousician, Fender Play, Simply Guitar, Guitar Tricks), while staying free and private.

## 2. Decisions the owner made

These came from the owner and are fixed:

- **The app is the teacher.** It's for self-guided learning, with no human instructor in the loop.
- **Built around their daughter.** She's a teenage beginner and a Zach Bryan fan.
- **Multiple users.** Different people can each have their own profile and progress. Everyone who will use it starts as a beginner.
- **Free.** No paywall, subscriptions or premium tiers.
- **Private, at home only.** It is not published to any app store and not available to the public.
- **Spotify Premium integration is required.** The household has Spotify Premium.
- **The learner picks the songs** they want to learn, and the app breaks each song down into its parts.
- **All three ways of getting a song breakdown are offered** (section 6.5): AI draft, typed in by hand, and analysis of an MP3 file.
- **Progress follows mastery.** The app moves a learner on naturally as they master each skill.
- **Lessons include images, diagrams, videos, animations and illustrations made by the builder** (Claude) as part of building the app.
- **A realistic 3D hand, placed by code, shows where the fingers go** (section 6.3). The owner approved this after a throwaway G-chord test, then found that hand looked terrible in a full example lesson. The owner preferred a more detailed MakeHuman hand, and on December 23 asked for the hands to be remodelled from it.
- **Claude skills are used** during development to help with building and quality (section 9).
- **Lyrics are not needed.** The owner is fine with leaving them out.
- **Mainly used on a desktop computer running Windows.**
- **Build approach B** (section 4): a web app that runs on the home computer.
- **Match the features of the popular paid apps** where a free, private app can. Section 6 says how each feature is covered.

## 3. Goals, non-goals and anti-goals

### Goals
- Take a complete beginner to playing real songs she chose, then onward to intermediate and advanced skills.
- Move each learner forward automatically as they master skills, and bring back skills that are getting rusty.
- Listen through the microphone and tell the learner whether they got it right.
- Teach with clear, accurate visuals: diagrams, a realistic 3D hand, animations, illustrations and narrated video-style lessons.
- Let a learner pick any song on Spotify and get a usable breakdown: capo, chords, strumming pattern, and parts (intro, verse, chorus, bridge).
- Include the practice tools and motivation features that paid apps have.
- Support several household members, each with their own progress.
- Cost nothing to run, apart from optional AI charges of a few cents per song and any MP3s the family chooses to buy.

### Non-goals
- Any public release, app store listing or accounts for people outside the household.
- A built-in library of licensed songs. Songs come from the learners' own choices (section 6.5).
- Filmed video of real people. The builder's narrated animated lessons take its place, with optional embedded YouTube lessons for seeing a real person play.
- Leaderboards, community features or competing with other players.
- Other instruments (bass, ukulele, piano, singing).
- Phone or tablet versions. The desktop browser is the target.
- Lyrics. The app does not store, fetch or generate lyrics.

### Anti-goals: this fails if...
- **It feels like homework or like a kids' app.** She's a teenager. It should feel like a modern music app.
- **It needs a parent to start it or to fix something every day.**
- **The lessons break when Spotify changes its rules.** Spotify tightened its developer rules in November 2024 and again in February 2026. Lessons, drills and the tuner must work with no Spotify connection at all.
- **A visual teaches something wrong.** Any picture she's meant to copy (hand position, fret, finger) must be exactly right.
- **AI-written chords are shown as fact.** An AI breakdown stays marked as an unchecked draft until someone confirms it.
- **Progress feels stuck or random.** She should always see what she's mastered, what's next and why.
- **Someone loses their progress** because the computer had a problem and there was no backup.

## 4. Approaches considered

| | Approach | Trade-offs | Verdict |
|---|---|---|---|
| A | A private website on free hosting, opened from a bookmark | Nothing to install, and it works on any home computer. But it's on the internet behind a password and depends on free hosting tiers. Free hosting also can't run the heavy software that analyzes MP3s, so MP3 breakdowns would happen in the browser: less accurate, with no verse and chorus labels. | Not chosen |
| **B** | **A web app that runs on the home computer.** It's used in a web browser and started from an icon. | It's fully private, and the MP3 analysis can use the best free tools, which find chords, beats and labeled parts. It needs a one-time setup, works only on that computer, and progress stays on that computer, which is why a backup is built in. | **Chosen by the owner** |
| C | A downloadable desktop program | Playing full Spotify songs inside a desktop program framework is much harder than in a browser, because the browser's protected-content support isn't included by default. It's also more work to build and update, with no benefit for this use. | Ruled out |

For song breakdowns, the owner was offered AI drafts, hand entry and MP3 analysis, with AI drafts recommended. **The owner chose all three.**

## 5. Constraints

### Spotify (as of December 2026)
- **Development Mode** fits a private app. The developer app's owner needs an active Premium account, and the app may have at most **5 authorized users**. Each user must be added in the Spotify Developer Dashboard. So at most 5 household members can use the Spotify features. Everyone else uses everything else.
- **Full song playback** comes from the Spotify **Web Playback SDK** in the browser. The person signed in must be on Premium; the "mobile-only" Premium plans don't count. A Family plan member counts.
- **The app can** play, pause, seek and read the current playback position. That's enough to repeat a section by jumping back to its start.
- **The app cannot** change speed or pitch (Spotify forbids altering its content), and it cannot get the song's audio.
- **No audio analysis from Spotify.** New apps no longer get tempo, key, beat or section data. The app must not analyze Spotify's audio, including through the microphone. See the listening rules in section 6.4.
- **Redirect URI:** Spotify requires loopback redirect URIs to use the IP literal, for example `http://127.0.0.1:<port>/callback`, not `localhost`.
- **The rules keep changing.** Keep all Spotify code behind one module, so the rest of the app works without it. Before building, check every Spotify endpoint the app uses, such as search, playlists, liked songs and playback control, against the list of endpoints still allowed in Development Mode (Spotify's February 2026 migration guide).

### The home computer
- **Operating system: Windows.** The launcher, setup and file locations are Windows-specific. No Mac or Linux support is needed.
- **Windows microphone privacy:** Windows must be set to let apps and the browser use the microphone. The first-run check detects a blocked microphone and explains how to turn it on.
- **A microphone is required** for the tuner and the listening feedback. Many desktops don't have one, so a webcam mic or a USB mic is needed.
- **Recommended browser:** Edge, which comes with Windows, or Chrome. Microphone access works on `http://127.0.0.1` because browsers treat loopback addresses as secure.
- **Internet** is needed for Spotify, AI breakdowns, YouTube lessons and (optionally) the most natural-sounding narration voices. Lessons, drills, the tuner, the metronome and saved songs must work offline.

### AI breakdowns
- These need an Anthropic API account, which is separate from any Claude chat subscription, with a small prepaid balance. The key is stored only on the home computer and never sent to the browser.
- Estimated cost is about 5–10 cents per song, paid once per song.

### Copyright
- No copyrighted songs, tabs or lyrics are bundled with the app.
- MP3s are files the family owns, stored only on that computer.
- Free open-source parts, such as three.js (MIT license), ship with their license notices. The 3D hand comes from MakeHuman, which is public domain (CC0); the app credits it anyway.

## 6. What the app does

### 6.1 Users and profiles

- **"Who's playing?"** When the app opens, it shows each person's name and picture, plus "Add a person".
- **Each profile has its own:**
  - skill progress and mastery
  - practice history, streaks, badges and daily goal
  - recordings
  - settings, such as left-handed mode
  - Spotify sign-in (optional)
- **Shared by everyone:**
  - My Songs and their breakdowns (a song broken down once is ready for all)
  - MP3 files
  - the AI key
  - microphone setup

  Each person's progress on a song is their own.
- **A parent profile** manages household settings: the AI key, the backup folder, and adding or removing people. Learners can't change these.
- **An optional PIN per profile**, off by default, for anyone who wants their progress kept private.
- **Everyone starts at the beginning.** There's no placement check, because every expected user is a beginner. It could be added later if an experienced player joins.

### 6.2 Learning path: a skill map that follows mastery

The course is a **map of skills** rather than a fixed list of lessons. Each skill lists the skills it builds on. Examples:

- each chord (G, C, D, Em…)
- each chord change (G↔C, C↔D…)
- each strumming pattern
- using a capo
- reading tab
- each fingerpicking pattern
- each technique (hammer-ons, barre chords…)

Each skill has one or more lessons and drills attached.

**Levels group the skills** (the earlier "stages" of the course):
- **Level 0, Before your first note:** parts of the guitar, how to hold it and sit, tuning with the app's tuner, string names, holding a pick, how a capo works, reading chord diagrams.
- **Level 1, Beginner:** the first open chords (Em, Am, C, G, D, then A and E), changes between them, basic strumming (all downstrums, then D-DU-UDU and other common patterns), keeping time, and the first full song.
- **Level 2, Getting comfortable:** more chords (Cadd9, Dsus, an easy F), smooth changes at tempo, more strumming patterns, using a capo to play in different keys, simple fingerpicking, basic Travis picking.
- **Level 3, Intermediate:** barre chords, hammer-ons and pull-offs, riffs and intros, basic theory (keys, the I–IV–V pattern, why a capo changes the key), ear training.
- **Level 4, Advanced:** the pentatonic scale and soloing, improvising over backing tracks, alternate tunings, advanced fingerstyle.

**Mastery.** Each skill moves through **New → Practicing → Solid → Mastered**, based on what the listening feedback measures:
- **Accuracy:** clean notes and chords, every string ringing.
- **Speed:** reaching the target tempo for that skill.
- **Consistency:** good results across at least two practice sessions on different days, not one lucky try.

The builder sets the exact thresholds per type of skill and tunes them with real playing (section 10).

**Natural progression:**
- **Drills speed up on their own.** A chord change starts slow, and the tempo creeps up as she gets cleaner. It eases back if accuracy drops.
- **A daily practice session is built for her** from her daily goal. It has a warm-up on something she knows, a review of anything due or getting rusty, the next new skill whose earlier skills are solid, then song time.
- **Rusty skills come back.** Mastered skills return for quick reviews at growing intervals (spaced review). A failed review sends a skill back to Solid for more practice.
- **Songs are suggested when she's ready.** Songs in My Songs are ranked by how many of their chords and patterns she's mastered. When all of a song's skills are at least Solid, it's marked "ready to learn". The beginner version of a song is used until she's mastered the full version's chords.
- **Level-ups are celebrated.** Finishing a level or mastering a song gets a moment of recognition.
- **Nothing is locked.** She can open any lesson or song at any time. The app always shows the recommended next step. If she tries something before she's ready for it, it says what would make it easier, for example: "This uses a G↔D change; you're at Practicing on that."

**Home screen** (rough layout):

```
 Today's practice · 20 min                    6-day streak
 1. Warm-up: G ↔ C changes (now at 70 bpm)         4 min
 2. Review: Em is getting rusty                    3 min
 3. New skill: the D-DU-UDU strum                  6 min
 4. Song: [her song], verse                        7 min
 Beginner skills: ████████░░ 14 of 22 mastered
```

Lessons and the skill map are stored as **data files** (for example Markdown plus JSON), so new lessons and skills can be added without code changes.

### 6.3 Lesson media: images, diagrams, animations, illustrations and video

The builder (Claude) creates all lesson media while building the app. It ships with the app, so nothing is generated on the home PC and there's no running cost.

- **Diagrams**, drawn by code from data, so every finger, fret and string is exactly right:
  - chord boxes and fretboard maps
  - tab
  - strumming notation and rhythm grids

  They scale cleanly and mirror automatically in left-handed mode. Finger markers are always solid and labeled with the finger's name or number, never faded. The first sample lesson showed that faded, unlabeled markers are easy to miss.
- **A realistic 3D hand on a 3D guitar neck**, so she sees exactly how a real hand makes each chord. The remodelled hand plays G, C and D in the [example lesson](https://claude.ai/artifact/CPSpHpBLDB7FHXaa2yeLti). The older [G chord test](https://claude.ai/artifact/5SQehJAntwTQeAYQYtTuWF) still shows the first hand.
  - **The hand starts from the free MakeHuman body model** (public domain, CC0), using a young woman's left hand. Its joints are moved to where real knuckles are. Rounded nails, knuckle folds, tendons, faint veins and fine skin texture are added by code. It has a wrist joint and a denim sleeve a few centimetres up the forearm. It's shown with the three.js 3D library.
  - **Code places the fingers.** A solver bends each joint until the skin of every fingertip sits on its string, just behind the right fret. It keeps the fingers arched over the other strings, the thumb behind the neck, the wrist nearly straight, and the fingers clear of the neck and each other. In the example lesson, every fingertip is within 1 mm of its target, and the string dips to the board under the finger.
  - **Any chord, no drawing.** The solver reads the chord's diagram data, so every chord in the app gets its own 3D hand automatically.
  - **Poses and light are worked out when the lesson is built** and stored with it. The light is calculated in Blender, including the soft glow of light passing through skin, which is most of what makes the hand look real. Each chord takes about a minute of computer time and adds about 170 KB to the app. Lessons open quickly, and tests can check every chord (section 9).
  - **She can watch and explore.** The fingers move into place one at a time, in step with the narration, and the strings shake when they sound. There are four camera angles: a 3/4 view, front (like a lesson video), "your view" (looking down at the neck as a player does) and a close-up. She can also drag to turn the guitar any way, for example to see the thumb behind the neck.
  - **Each profile picks a skin tone** for the hand, from five to start with. Left-handed mode mirrors the whole scene, so the same poses and light work for a right hand.
  - **Limits:** it looks like a very good 3D render, not a photo. During a change, the light blends between the two chords, so it's slightly less exact while the fingers move. If the computer can't show 3D graphics, the 2D diagram appears instead.
  - **Still to do:** the owner's verdict on the remodelled hand, the other chords, barre chords (one finger flat across several strings, which the solver hasn't tried yet), and a check against real photos of each chord. Photo sites couldn't be reached while the hand was being made.
- **Animations**, also drawn by code and timed to the app's audio:
  - fingers moving into place on the fretboard
  - the path each finger takes in a chord change
  - strumming arrows and a strumming hand moving with the beat
  - rhythm counting and capo placement

  Every animation can be played, paused, slowed down, stepped through and repeated.
- **Illustrations:** the parts of the guitar, sitting and holding posture, pick grip, the fretting-hand shape, tuning pegs and putting on a capo. They're drawn as vector artwork in one consistent style, matching the app's look, and checked against references for accuracy.
- **Video-style narrated lessons:** a voice explains while the animations and illustrations play, with real guitar sound. They play like short videos but are built live in the app, so she can pause, slow down or repeat any step. Captions are always available.
  - The narration voice uses the voices built into Windows and Edge, which are free. The most natural ones need internet, and the offline ones are the fallback.
  - The builder may instead record the narration ahead of time with a free, open-source voice engine (such as Piper) if that sounds better. It must stay free.
- **Guitar sound** for chord samples, demonstrations and backing tracks comes from free sampled acoustic-guitar sound libraries.
- **AI-generated images are for decoration only:** lesson cover art, badges, backgrounds, the app icon. They're never used for anything she's meant to copy, because image generators often get hands, fingers and frets wrong. The builder checks every image before using it.
- **Hand-picked YouTube lessons** stay as an optional extra on lessons where seeing a real person play helps.

### 6.4 Listening feedback (the microphone)

This is the feature paid apps are best known for, the hardest part to build, and the source of the mastery data. It all runs in the browser using the Web Audio API.

- **Single notes:** pitch detection (a YIN or MPM-style algorithm) checks whether she played the right note, in tune and on time.
- **Chords:** the app knows which chord she *should* be playing, so it **checks that chord** rather than trying to recognize any chord. It compares the notes it hears with the notes the chord should have. It should be forgiving: it reports "sounds right", or names the string that sounds wrong or muffled where it can tell.
- **Rhythm:** detecting each strum gives its timing, which the app compares with the beat to score strumming exercises.
- **Latency calibration:** a one-time "play along with the clicks" step measures the delay of the microphone and speakers.
- **Spotify rule:** the app never analyzes Spotify's audio. While a Spotify song is playing, scoring is **off** unless she switches on "I'm wearing headphones", so the microphone hears only her guitar.

### 6.5 Songs

**Picking a song.** A learner signs in to Spotify once. They can search Spotify or browse their playlists and liked songs, then add a song to **My Songs**. A song in My Songs can have a Spotify track, an MP3, or both. To attach an MP3, pick the song first and then add the file. A song added from an MP3 alone works too.

**Getting the breakdown.** There are three options, and all three produce the same song format:

1. **Ask the AI.** The app sends the song title and artist to Claude (Anthropic API, model `claude-opus-5-5`) and asks for structured JSON: key, capo, tuning, tempo, strumming patterns, and each part with its chords. It also asks for a beginner version that replaces hard chords with easier ones, and an honest confidence note. If the AI doesn't know the song well, it must say so rather than invent chords. Lyrics are never requested. The result is marked **"AI draft – not checked yet"** until someone confirms it. A running total of AI spending is shown in settings.
2. **Type it in.** An edit screen for entering parts and chords by hand, for example copied from a chord website. This same screen is used to fix the other two options.
3. **Analyze an MP3.** Choose an MP3 the family owns. A background job on the computer finds the beats, tempo, chords and labeled parts (intro, verse, chorus, bridge, outro) using free, open-source music analysis tools. It takes a few minutes per song and shows a progress bar. Automatic chord detection gets most chords right but not all, so the result is also marked as a draft.

**Lining a breakdown up with the recording.** For Spotify songs, a **tap-along** step plays the song while the learner presses the space bar at the start of each part. The app records the playback position at each tap, and the times can be nudged afterward. MP3 analysis gives times automatically, plus an offset control in case the MP3 and Spotify versions start at slightly different points.

**The song screen** (rough layout):

```
 Song title — Artist              Capo 2 · Strum: D  D U  U D U
 [▶ Play]  [⟲ Repeat this part]  [Beginner version ⇄ Full version]

 Intro    G   Em   C   D        ✓ mastered
 Verse    G   Em   C   D        ← practicing now
 Chorus   C   G    D   Em       Em: Practicing → go to lesson
 Bridge   Am  C    G   D
```

- During playback, the current part and chord are highlighted.
- Each chord shows the learner's own mastery and links to its lesson.
- **Practice options per part:** play the real recording (Spotify) and repeat a part; play along with the app's own **backing track** at any speed; or, for MP3 songs, **slow the real recording down** without changing pitch. That's allowed because it's the family's own file, not Spotify's.
- Song practice feeds mastery: clean passes through a part count toward the skills that part uses.

### 6.6 Play-along mode (game-style)

Chords or notes scroll toward a "now" line in time with a backing track or an MP3. The learner plays along, and the listening feedback scores them: hits, misses and a streak counter. It works with the app's own backing tracks and with MP3 songs. With Spotify songs it shows the moving chord chart, scored only in headphones mode (section 6.4).

### 6.7 Practice tools
- **Tuner:** standard tuning, and it knows when a capo is on.
- **Metronome** with adjustable tempo, beats per bar and accented first beats.
- **Chord library:** a diagram, the 3D hand and an animation for each chord, plus a sound sample and beginner alternatives.
- **Chord-switching trainer:** pick two chords and count clean changes in a minute, with listening feedback.
- **Strumming trainer:** shows a pattern with animated arrows, plays it at a set tempo and scores her timing.
- **Backing tracks:** the app plays any chord progression at any tempo using sampled guitar sounds.
- **Repeat a section and slow it down:** repeat works everywhere. Slowing down works for the app's own sounds and for MP3s, not for Spotify.
- **Recorder:** record yourself, play it back and keep it on the computer.

### 6.8 Motivation and progress
- A daily practice goal in minutes, and practice streaks.
- Points and badges for mastering skills, finishing levels and learning songs.
- The skill map shows mastered, in-progress and up-next skills at a glance.
- A practice log and charts of minutes per week, skills mastered over time and songs learned.
- Reminders as desktop notifications while the app is open. Anything beyond that is out of scope.

### 6.9 Settings
- Per profile: name and picture, left-handed mode (mirrors all diagrams, animations and illustrations, and switches the 3D hand to a right hand), the 3D hand's skin tone, daily goal, optional PIN, and Spotify sign-in and sign-out.
- Household (parent profile only): the AI key, the AI spending total, the backup folder, managing profiles, and microphone choice and latency calibration.

### 6.10 Backup
- **A one-click backup** saves everything to a single file: all profiles and their progress, songs, breakdowns and recordings. MP3s are optional because of their size.
- **Restore** from that file.
- **An automatic weekly backup** to a folder the parent picks. The default suggestion is a OneDrive folder, since Windows usually syncs it to the cloud.

## 7. How it's built (approach B)

These are the builder-level calls made so far. The builder may refine them.

- **Runs on the home computer.** A small local server serves the app and its data at `http://127.0.0.1:<port>`, and only on that address, so other devices can't reach it. A Windows desktop and Start menu shortcut starts the server in the background, with no console window, and opens the browser. A "Quit" control in the app, or a tray icon (builder's call), stops it.
- **Front end:** TypeScript and React in the browser. It handles:
  - the Spotify Web Playback SDK
  - the microphone and audio analysis (Web Audio API and AudioWorklet)
  - sampled guitar sound
  - the diagrams, animations and narrated lessons (SVG and JavaScript animation, timed to the audio clock)
  - the 3D hand and guitar (three.js and WebGL). The library and hand model ship with the app, so the 3D hand works offline.
- **Hand-pose solver:** a self-contained, fully tested developer tool in Python, using Blender for the light. It takes a chord's diagram data and gives back a natural, collision-free pose and the light on the skin. It runs only when lessons are built. The app ships the results, so nobody at home needs Blender.
- **Server:** Python, because the best free music-analysis tools are in Python. It handles:
  - saved data and profiles
  - the MP3 analysis jobs
  - AI requests (which keep the API key off the browser)
  - backups
- **Mastery engine:** a self-contained, fully tested module. It takes attempt results from the listening feedback and gives back mastery levels, tempo targets, review due dates, the daily session and song readiness.
- **Spotify sign-in:** Authorization Code with PKCE, with the redirect going to the loopback IP. Tokens are stored per profile.
- **Storage:** a SQLite database plus folders for MP3s and recordings, all under `%LOCALAPPDATA%\GuitarLessons`.
- **Offline-first:** everything except Spotify, AI, YouTube and the online narration voices works without internet.
- **Updates:** the code lives in this GitHub repo. An "update" script pulls the latest version and restarts the app.
- **Setup:** a one-time PowerShell install script sets up Python (for example through `winget`), the dependencies and the shortcuts. The front end ships already built, so the home PC doesn't need JavaScript build tools. A first-run screen walks a parent through creating profiles, the Spotify developer app, the AI key and the microphone check.
- **Windows check for MP3 analysis:** some popular music-analysis libraries are built for Linux and Mac first and can be hard to install on Windows. Choose tools that install cleanly on Windows, and prove it on Windows early in Stage 2. If none does, running the analysis inside WSL is the fallback.

## 8. Build stages

Each stage can be used as soon as it's finished. This order is the builder's call, and the owner can reorder it.

1. **Stage 1, Her first months:**
   - setup and the desktop icon
   - profiles, the parent profile and backup
   - tuner, metronome and chord library
   - Levels 0 and 1 of the skill map, with their lessons and all their media: diagrams, the 3D hand for every chord in those levels, animations, illustrations and narrated lessons
   - listening feedback (notes, expected-chord checks and strum timing)
   - the mastery engine: mastery levels, automatic tempo increases, the daily session and spaced review
   - the chord-switching and strumming trainers
   - Spotify sign-in, song picker, playback and repeating a part
   - song breakdowns by **AI** and **typed in**, plus tap-along timing and song readiness
   - streaks and a daily goal
2. **Stage 2:**
   - song breakdowns from **MP3 analysis**, plus slowing MP3s down
   - play-along game mode with scoring
   - backing tracks
   - recorder
   - full badges and progress charts
3. **Stage 3:** Levels 2 and 3, with their media (fingerpicking, barre chords, riffs, theory, ear training).
4. **Stage 4:** Level 4, with its media (scales, soloing, improvising, alternate tunings, advanced fingerstyle).

## 9. Development and quality

The owner asked for Claude skills to be used where they help with building and quality.

**How the work is run** (superpowers skills):
- **writing-plans** turns this design into a step-by-step plan for each stage.
- **subagent-driven-development** or **executing-plans** carries the plan out.
- **using-git-worktrees** keeps each stage's work isolated, and **finishing-a-development-branch** wraps it up.
- **test-driven-development** is used for all logic: the mastery engine, daily-session builder, spaced review, song format, chord checking, the hand-pose solver, the storage layer and backup and restore.
- **systematic-debugging** is used for any failure, and **verification-before-completion** means nothing is called done without evidence.
- **requesting-code-review** and **code-review** review each stage, **simplify** cleans it up, and **security-review** checks the parts handling data and keys. That covers the server listening only on `127.0.0.1`, the AI key, Spotify tokens and profile PINs.

**Design and content:**
- **frontend-design** sets a distinctive, modern look a teenager wants to use, not a template.
- **design:design-system** keeps buttons, cards, diagrams and colors consistent everywhere.
- **design:ux-copy** sets the tone of lesson text, encouraging feedback messages, empty screens and error messages.
- **design:accessibility-review** checks contrast, keyboard use, caption coverage and readable text sizes.
- **design:design-critique** reviews each screen before it's finished.
- **design:user-research** plans short, informal sessions where the daughter tries each stage, to find what confuses or bores her.
- **dataviz** handles the progress charts and the skill map's at-a-glance view.
- **logo-design** creates the app icon and name, and the **svg** skills clean up illustration artwork.

**Feature-specific:**
- **claude-api** is used for the AI song breakdown: current model, structured output, refusal handling and cost.
- **run** launches the app and takes screenshots to confirm changes work in the real app.

**Testing:**
- **Automated tests** cover all logic, as above.
- **Listening-feedback tests** use recordings from an open dataset of annotated acoustic-guitar recordings (such as GuitarSet), plus recordings made on the home PC once she has her guitar.
- **3D hand tests** run on every chord in the app, both held and at several points through every chord change in a lesson. Each fingertip must land within 1.5 mm of its target. No part of the hand may go more than 1 mm into the neck, or more than 0.5 mm into another finger (real skin squashes about that much). The hand drawn in the browser must match the solved one within 0.2 mm. The builder also screenshots each chord from every camera angle and checks them by eye.
- **Browser tests** (Playwright) cover the main flows: choosing a profile, a lesson, a drill, adding a song and a breakdown.
- **Windows tests:** development happens in Linux cloud sessions, so the installer, shortcuts and Windows-specific parts are tested on a Windows machine. That can be GitHub Actions' Windows runners (builder's call), with a final check on the home PC.
- **A short checklist each stage** for the owner to run on the home PC with the real microphone and guitar.

## 10. Calls made by the designer (not discussed with the owner)

These are proposals the owner can overturn:

- **A shared song library** with progress kept per person.
- **A parent profile** controls household settings. **PINs** are optional and off by default.
- **Mastery levels, criteria and spaced review** as described in section 6.2. The exact thresholds are tuned with real playing.
- **Nothing is locked.** The app recommends, but never blocks.
- **Code-drawn diagrams and animations** for anything a learner copies. AI-generated images are for decoration only.
- **A remodelled MakeHuman hand** for the 3D hand. The owner chose MakeHuman over the first hand, then asked for the remodel.
- **The narration voice** uses free Windows/Edge voices or a free open-source voice engine, with captions always available.
- **YouTube lessons are optional extras**, not the main teaching.
- **Build order** as listed in section 8. All three breakdown methods are kept, but MP3 analysis comes in Stage 2 because it's the heaviest to build.
- **AI model:** `claude-opus-5-5`. If the AI doesn't know the song, it must say so rather than guess.
- **Scoring during Spotify playback** happens only in headphones mode.
- **Learners do the day-to-day work themselves**, including adding songs and fixing chords, so the edit screen must be easy. A parent handles only setup and household settings.
- **Look and feel:** a modern, dark, music-app style, not a kids' game. Recommendation: show the daughter mockups before the screens are built.
- **An acoustic guitar with a capo** is assumed throughout. An electric guitar also works.

## 11. Left to the builder

- Exact libraries: pitch detection, chord-check approach, MP3 chord and structure analysis, time-stretching, guitar samples, animation and charting.
- Exact visual design and illustration style, within the look-and-feel direction above.
- The hand-pose solver's tuning: preferred hand position, joint limits and how strongly each is held. Chords that need a hand-picked thumb or wrist position get one. The tests found that natural poses need pressing fingers that arch (a well-bent middle joint), a relaxed, curled pinky hovering near the strings, a final step that settles each fingertip on its target, and its own hand position for tight shapes like D. Two fingers in the same fret sit slightly staggered.
- The full lesson text, narration scripts and the specific YouTube lessons, checked to embed and play.
- Mastery thresholds, the tempo-increase rules and review intervals, tuned with real playing.
- Thresholds for "sounds right" in listening feedback, tuned with real acoustic-guitar recordings.
- The database layout and the backup file format.
- Whether the AI may look the song up on the web to improve accuracy. That would add about a cent per lookup.

## 12. Questions put to the owner

- **Windows or Mac?** Windows (answered).
- **Who else will use it?** Everyone who might use it is starting as a beginner (answered). So there's no placement check, and the advanced levels stay in later stages.
- **Is there a date to aim for**, such as the day her guitar arrives? Not answered. **Default:** no deadline, and the build follows the stages in section 8. If a date comes up, Stage 1 gets trimmed to tuning, first chords, chord-switching drills and one song.
- **Which Spotify accounts will people sign in with?** Not answered. **Default:** each person can sign in with their own Premium account (a Family plan member counts), up to Spotify's limit of 5. Whoever registers the Spotify developer app also needs Premium.
