# FretFlow — Guitar Fretboard Note Trainer

An interactive, zero-dependency web application for mastering the notes across all 6 guitar strings from the open strings (`0`) up to the `12th` fret.

## Features

- **String Focus & Full 6-String Fretboard**:
  - Click any string (`6th · Low E` through `1st · High e`) to add it to or remove it from practice. Click `All 6 Strings` to select the entire fretboard.
  - Realistic fretboard layout with tapered frets, bone nut, inlay markers (`3, 5, 7, 9`, and double inlay at `12`), accurate string gauges, and Web Audio API plucked guitar string synthesis.
- **Learn Mode (Momentary Random Flash)**:
  - Uses a non-repeating shuffled deck to flash each note on your selected strings momentarily before reshuffling for the next round.
  - **Flash Speed Slider (`5.0s` → `0.65s`)**: Continuous logarithmic slider with magnetic detents and clickable presets (`Relaxed 5s`, `Slow 3s`, `Medium 1.7s`, `Fast 1s`, `Blitz .65s`).
  - **Show `'?'` First (`5.0s` → `0.4s`)**: Active-recall delay, enabled by default, with its own toggle switch and magnetic detent slider (`Relaxed 5s`, `Slow 2.5s`, `Medium 1.5s`, `Fast .8s`, `Blitz .4s`) that highlights the target fret with `?` before revealing the note name.
  - **Peek Notes & Free Exploration**: Toggle a reference overlay of all notes on your focused strings, or click any fret while paused to hear its pitch and inspect its note.
- **Test Mode (Bidirectional Note ↔ Fret Quiz)**:
  - **Given Fret → Name Note**: Highlights a `?` on one of your selected strings; answer via the chromatic note pad or keyboard input (e.g., `F#` or `Gb`).
  - **Given Note → Find Fret**: Prompts a target note; answer by clicking directly on the fretboard, selecting a fret button (`Open (0)`–`12`), or typing the fret number (recognizing both `0` and `12` when Open `0` is enabled for the octave note).
  - **Mixed Mode**: Randomly alternates between both directions with live score, accuracy, and streak tracking.
- **Global Guitar Tuner Companion**:
  - Accessible anytime from the top bar alongside Learn Mode or Test Mode (even when collapsed while listening, the top-bar button displays the live detected note, cents offset, and tuning status LED).
  - **YIN Fundamental Pitch Detection**: Time-domain monophonic pitch tracking (`A4 = 440 Hz`) with `52–1400 Hz` bandpass filtering and temporal median/EMA smoothing that accurately resolves low guitar fundamentals (`Low E2 = 82.4 Hz`) without octave jumping.
  - **Standard (`E A D G B e`) & Chromatic Modes**: Precision `−50¢` to `+50¢` cents gauge with `±5¢` in-tune sweet spot, `Tune UP ↑` / `Tune DOWN ↓` coaching cues, automatic or manual target-string lock, and playable Web Audio open-string reference tones.
- **Global Metronome Companion**:
  - Accessible anytime from the top bar so it can keep time alongside Learn Mode, Test Mode, or free fretboard practice (even when collapsed, the top-bar button displays the live BPM and a pulsing beat LED).
  - **Sample-Accurate Timing**: Web Audio lookahead scheduler (`40–240 BPM`) with slider, `−` / `+` steppers (hold to repeat, `Shift+Click` for `±5 BPM`), and **Tap Tempo**.
  - **Time Signatures & Visual Beat Dots**: Supports `2/4`, `3/4`, `4/4`, and `6/8` with accented Beat 1 downbeats (plus secondary Beat 4 pulse in `6/8`) and numbered visual beat indicators.
- **Practice Filters**:
  - Filter to **All 12** chromatic notes, **Naturals (A–G)** only, **♯ / ♭ Only**, or fretboard **Markers** (`3, 5, 7, 9, 12`).
  - Display accidentals as **Sharps (`♯`)**, **Flats (`♭`)**, or **Both (`♯/♭`)**.
  - Include or exclude **Open Strings (`0`)**.

## Keyboard Shortcuts

| Shortcut | Mode | Action |
| :--- | :--- | :--- |
| `Space` | Learn Mode | Start / Pause momentary flash loop |
| `→` (Right Arrow) | Learn Mode | Step to next random note |
| `Space` / `Enter` / `→` | Test Mode | Advance to next question after answering |
| `T` | Any Mode | Open tuner & start / stop microphone |
| `M` | Any Mode | Start / Stop metronome |

## Running Locally

No build tools or external packages are required. Serve the directory with any static HTTP server, for example:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000` in your browser.

## Project Structure

- `index.html` — Semantic application layout, tuner & metronome companion strips, fretboard stage, and Learn/Test decks
- `styles.css` — Studio dark theme, responsive 6-string fretboard rendering, precision tuner cents gauge, and detent sliders
- `theory.js` — Standard tuning pitch/frequency calculations, YIN pitch detection & temporal smoothing, enharmonic formatting, and non-repeating shuffled decks
- `audio.js` — Web Audio API plucked guitar string synthesizer, microphone tuner input conditioning, metronome click synthesis, and feedback cues
- `app.js` — Fretboard state renderer, live guitar tuner engine, Web Audio metronome scheduler, Learn Mode flash timer engine, and Test Mode quiz logic

## License

This project is licensed under the [Apache License 2.0](LICENSE).
