# StringHabit — Guitar Fretboard Note Trainer

An interactive web application built with **React 19**, **Vite**, **TypeScript**, and **Tailwind CSS v4** for mastering the notes across all 6 guitar strings from the open strings (`0`) up to the `12th` fret.

## Features

- **Unified 4-Tab Navigation**: Hash-routed views (`#/learn`, `#/test`, `#/tuner`, `#/metronome`) with background metronome playback and a live header status indicator.
- **String Focus & Full 6-String Fretboard**:
  - Toggle any string (`1`–`6`) or `All 6` directly on the fretboard to focus your practice.
  - Realistic fretboard layout with tapered frets, bone nut, inlay markers (`3, 5, 7, 9`, and double inlay at `12`), string gauges, and Web Audio API plucked guitar string synthesis.
- **Learn Mode (Momentary Random Flash)**:
  - Non-repeating shuffled deck across your selected strings and active filters.
  - **Flash Pace** presets: `5s`, `3s`, `1.7s`, `1s`, and `.65s`.
  - **Recall Delay** presets: `Off`, `1.5s`, `2.5s`, and `4s` to highlight the target fret with `?` before revealing the note name.
  - **Peek Notes & Free Exploration**: Toggle a reference overlay of notes on your focused strings, or click any fret to hear its pitch and inspect its note.
- **Test Mode (Bidirectional Note ↔ Fret Quiz)**:
  - **Fret → Note**, **Note → Fret**, and **Mixed** quiz modes with instant visual/audio feedback and live Score, Accuracy, Streak, and Best Streak tracking.
- **Tuner View**:
  - **Guitar Strings** and **Chromatic** modes with multi-tuning presets (**Standard**, **Drop D**, **Half-Step Down (E♭)**, and **Open G**).
  - Real-time YIN fundamental pitch detection (`A4 = 440 Hz`), auto or locked string targeting, live mic input meter, 12-note chromatic reference grid, and playable reference tones.
- **Metronome View**:
  - Sample-accurate Web Audio lookahead scheduler (`40–220 BPM`) with `−5` / `−1` / `+1` / `+5` steppers, **Tap Tempo**, and **Tempo Presets** (**Largo** through **Presto**).
  - Supports `4/4`, `3/4`, `6/8`, and `2/4` time signatures, **Quarter** / **Eighth** / **Triplet** subdivisions, **Accent Beat 1** toggle, and visual beat pads.
- **Practice Filters**:
  - Filter to **All 12** chromatic notes, **Naturals**, **♯ / ♭**, or **Markers** (`3, 5, 7, 9, 12`).
  - Display accidentals as **Sharps (`♯`)** or **Flats (`♭`)**.
  - Include or exclude **Open Strings (`0`)**.

## Keyboard Shortcuts

| Shortcut                | View      | Action                                   |
| :---------------------- | :-------- | :--------------------------------------- |
| `Space`                 | Learn     | Start / Pause momentary flash loop       |
| `→` (Right Arrow)       | Learn     | Step to next random note                 |
| `Space` / `Enter` / `→` | Test      | Advance to next question after answering |
| `T`                     | Tuner     | Start / Stop microphone                  |
| `M`                     | Any View  | Start / Stop metronome                   |
| `Space`                 | Metronome | Start / Stop metronome                   |

## Running Locally

### Prerequisites

- **Node.js 22.22.2+** (`24.15+` or `26+` also supported; see `.nvmrc`) and **npm**

### Commands

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

Other useful scripts:

```bash
npm run build         # Type-check and build production bundle to dist/
npm run preview       # Preview the production build locally
npm run typecheck     # Run TypeScript project reference checks
npm test              # Run unit tests with Vitest
npm run test:watch    # Run Vitest in watch mode
npm run lint          # Run ESLint
npm run format:check  # Check formatting with Prettier
npm run format        # Format files with Prettier
```

## Project Structure

- `index.html` — Application entry document
- `src/App.tsx` — Top-level view routing, state wiring, and layout shell
- `src/components/` — UI views and controls (`TopBar`, `FilterToolbar`, `FretboardStage`, `LearnDeck`, `TestDeck`, `TunerView`, `MetronomeView`, `QuickGuideModal`)
- `src/engine/` — Pure music theory, YIN pitch detection, `ShuffledDeck` (`theory.ts`), and Web Audio API synthesis/scheduling (`audio.ts`)
- `src/hooks/` — Stateful hooks for drills, quizzes, tuner, metronome, keyboard shortcuts, and `localStorage` preferences
- `src/data/` — Static presets for tunings, tempos, time signatures, filters, and quick guide copy
- `src/styles/` — Custom fretboard and visual styles (`fretboard.css`)

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, commit conventions, changelog guidelines, and pull request expectations.

## License

This project is licensed under the [Apache License 2.0](LICENSE).
