# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Added a per-exercise **Linear / Sequenced** playback order toggle for scale steps in the **Routine Editor**, with selectable **3s (1-2-3)**, **4s (1-2-3-4)**, and **Thirds (1-3)** melodic sequence patterns and live routine badges.

### Changed

- Changed **Practice** screen defaults so **Accent Beat 1** starts off (independent of the **Metronome** tab) and **Guide Tone** starts on.
- Changed the default direction for **Spider / Finger Warmup** exercises (including the built-in **Morning Warmup** routine and new warmup steps) to **Asc & Desc**.

## [2.3.0] - 2026-12-24

### Added

- Added the StringHabit fretboard favicon (`favicon.svg`, `favicon.ico`), Apple touch icon, and web app manifest icons.
- Added selectable fretboard wood color options (**Ebony**, **Rosewood**, **Pau Ferro**, **Roasted Maple**, and **Maple**) in **Settings → Fretboard** with wood-grain textures, matched inlay styles, high-contrast string tuning on lighter woods, and persistent preference saving.
- Added a dedicated **Practice** tab (placed before **Learn**) for **Practice Routines**, including a built-in **Morning Warmup** template (spider warmup, G–E Major scales, Pentatonics, and C Ionian 3NPS across `110 → 176 → 220 BPM`), custom routine builder/editor, beat-synced fretboard note tracking (`Frets 0–15`/`17`) with optional **Peek Notes**, **1-Bar Count-in**, and **Guide Tone** audio.

### Changed

- Replaced the top-bar `?` Quick Guide button with a **Settings** gear icon containing collapsible **About StringHabit** and **Fretboard** sections.
- Changed the top-bar **Sound On** / **Muted** toggle to a compact speaker icon (with a slash through the speaker when muted).
- Restricted the **Metronome** keyboard shortcut to **`M`** only (removed `Space` from Metronome so `Space` stays dedicated to Learn and Practice drills).
- Removed the focused string row background wash across all fretboard wood themes; focused strings remain highlighted by the amber string wire and string toggle badges.

### Fixed

- Repositioned the 12th-fret double inlay markers to sit centered between strings 2–3 and strings 4–5 instead of directly behind strings 2 and 5.

## [2.2.0] - 2026-12-23

### Changed

- Renamed the app from **FretFlow** to **StringHabit** and configured the `stringhabit.com` custom domain.

## [2.1.0] - 2026-12-22

### Added

- Added a subtle footer showing the app version (and branch name + short commit SHA on branch preview builds).
- Added the [Apache License 2.0](LICENSE), [NOTICE](NOTICE), and project license metadata.

### Changed

- Gave **Tuner** mode a distinct **violet** accent and top-bar indicator light so all four modes (**Learn** amber, **Test** cyan, **Tuner** violet, **Metronome** emerald) have unique colors.
- Removed the **Open (0)** filter selector in **Learn** and **Test** modes; open strings are now always included.

### Fixed

- Fixed concatenated CSS class names in the fretboard (and hardened tuner tick classes) that broke wound-string wires, string badge alignment, note puck visibility, clickable fret hover indicators, and string pluck animations after Prettier formatting.

## [2.0.0] - 2026-12-20

### Added

- Dedicated **Tuner** view with multi-tuning presets (**Standard**, **Drop D**, **Half-Step Down (E♭)**, and **Open G**), **Guitar Strings** and **Chromatic** modes, Auto String detection, 12-note chromatic reference grid, live mic input meter, and real-time YIN pitch detection.
- Dedicated **Metronome** view with **Quarter**, **Eighth**, and **Triplet** subdivisions, **Accent Beat 1** toggle, visual beat pads, **Tap Tempo**, `40–220 BPM` slider with `−5` / `−1` / `+1` / `+5` steppers, and quick **Tempo Presets** (**Largo** through **Presto**).
- Hash-based view routing (`#/learn`, `#/test`, `#/tuner`, `#/metronome`) with background metronome playback across tabs and pulsing live status indicator in the header.
- Synced Stitch v2 prototype assets and extracted style guide in `.stitch/`.

### Changed

- Redesigned the UI from the Stitch **FretFlow — Clickable Prototype (Clean & Intuitive)** with unified 4-tab navigation (**Learn**, **Test**, **Tuner**, **Metronome**), streamlined note filter toolbar, and inline string-focus toggles (`1`–`6` and `All 6`) directly on the fretboard.
- Simplified **Learn Mode** pace and active-recall delay controls from logarithmic detent sliders to crisp preset pills (**Flash Pace**: `5s`, `3s`, `1.7s`, `1s`, `.65s`; **Recall Delay**: `Off`, `1.5s`, `2.5s`, `4s`).
- Migrated frontend architecture from vanilla HTML5/CSS/JS to **React 19 + Vite + TypeScript + Tailwind CSS v4** while keeping Web Audio synthesis, YIN pitch detection, `ShuffledDeck` randomization, and `localStorage` preferences intact.

## [1.0.0] - 2026-12-20

### Added

- Interactive 6-string guitar fretboard trainer covering open strings (`0`) through the `12th` fret, with tapered fret proportions, bone nut, inlay markers (`3, 5, 7, 9`, double `12`), accurate string gauges, and Web Audio plucked string synthesis.
- Multi-string focus selection (`6th · Low E` through `1st · High e`, plus `All 6 Strings`) with Note Set filters (**All 12**, **Naturals (A–G)**, **♯ / ♭ Only**, **Markers**), accidental display styles (`♯`, `♭`, `♯/♭`), and optional **Open Strings (`0`)**.
- **Learn Mode**: non-repeating shuffled momentary note flash drills with logarithmic magnetic-detent sliders for Flash Speed (`5.0s` → `0.65s`) and active-recall **Show `'?'` First** delay (`5.0s` → `0.4s`, enabled by default), **Peek Notes** overlay, and click-to-hear free fretboard exploration.
- **Test Mode**: bidirectional quizzes (**Given Fret → Name Note**, **Given Note → Find Fret**, and **Mixed**), chromatic note pad, fret pad, keyboard input, and live Score, Accuracy, Streak, and Best Streak tracking.
- **Global Guitar Tuner Companion** (`T` shortcut): real-time YIN fundamental pitch detection (`A4 = 440 Hz`) with `52–1400 Hz` bandpass filtering, Standard (`E A D G B e`) and Chromatic modes, precision `−50¢` to `+50¢` cents gauge with `±5¢` sweet spot, auto/manual string lock, live top-bar status LED, and playable open-string reference tones.
- **Global Metronome Companion** (`M` shortcut): sample-accurate Web Audio lookahead scheduler (`40–240 BPM`), `−` / `+` steppers (`Shift+Click` for `±5 BPM`), Tap Tempo, `2/4`, `3/4`, `4/4`, and `6/8` time signatures with accented visual beat dots, and live top-bar BPM/beat LED.
- Responsive layouts for tablet and phone viewports, welcome onboarding modal with Help button, Feedback dialog with GitHub issue templates, and GitHub Actions workflow for GitHub Pages deployment.
- Extracted Stitch design system (`.stitch/DESIGN.md`), project metadata (`.stitch/metadata.json`), and static UI state snapshots for v2 design iteration.

[unreleased]: https://github.com/nulldriver/stringhabit/compare/v2.3.0...HEAD
[2.3.0]: https://github.com/nulldriver/stringhabit/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/nulldriver/stringhabit/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/nulldriver/stringhabit/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/nulldriver/stringhabit/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/nulldriver/stringhabit/releases/tag/v1.0.0
