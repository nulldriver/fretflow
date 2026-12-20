# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[unreleased]: https://github.com/nulldriver/fretflow/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/nulldriver/fretflow/releases/tag/v1.0.0
