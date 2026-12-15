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
- **Tuner Mode (Built-In Microphone Guitar Tuner)**:
  - Supports standard guitar tuning (`6th · Low E` through `1st · High e`: `E2–A2–D3–G3–B3–E4`) with manual target string selection and reference tone playback.
  - Real-time YIN pitch detection shows the detected note, closest target string, whether the pitch is flat, sharp, or in tune (`±5¢`), and a visual `−50¢` to `+50¢` tuning gauge.
  - Analyzes microphone audio transiently in memory without recording or storing audio, and stops microphone capture automatically when paused or switching modes.
- **Practice Filters**:
  - Filter to **All 12** chromatic notes, **Naturals (A–G)** only, or **♯ / ♭ Only**.
  - Display accidentals as **Sharps (`♯`)**, **Flats (`♭`)**, or **Both (`♯/♭`)**.
  - Include or exclude **Open Strings (`0`)**.

## Keyboard Shortcuts

| Shortcut | Mode | Action |
| :--- | :--- | :--- |
| `Space` | Learn Mode | Start / Pause momentary flash loop |
| `→` (Right Arrow) | Learn Mode | Step to next random note |
| `Space` / `Enter` / `→` | Test Mode | Advance to next question after answering |
| `Space` | Tuner Mode | Start / Stop microphone listening |
| `1` – `6` | Tuner Mode | Select target string (`1st · High e` – `6th · Low E`) |

## Running Locally

No build tools or external packages are required. Serve the directory with any static HTTP server, for example:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000` in your browser.

## Project Structure

- `index.html` — Semantic application layout, fretboard stage, and Learn/Test/Tuner decks
- `styles.css` — Studio dark theme, responsive 6-string fretboard rendering, detent sliders, and tuner gauge
- `theory.js` — Standard tuning pitch/frequency calculations, enharmonic formatting, and non-repeating shuffled decks
- `audio.js` — Web Audio API plucked guitar string synthesizer and feedback cues
- `tuner.js` — YIN time-domain pitch detection, tuning offset math, and non-recording Web Audio microphone engine
- `app.js` — Fretboard state renderer, Learn Mode flash timer engine, Test Mode quiz logic, and Tuner Mode controls
