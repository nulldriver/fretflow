---
name: FretFlow
colors:
  background: '#0b0e14'
  on-background: '#f3f6fc'
  surface: '#121722'
  surface-dim: '#0c1018'
  surface-bright: '#1b2336'
  surface-container-lowest: '#0b0f17'
  surface-container-low: '#0d121b'
  surface-container: '#121722'
  surface-container-high: '#181f2e'
  surface-container-highest: '#212a3d'
  surface-variant: '#221610'
  on-surface: '#f3f6fc'
  on-surface-variant: '#9aa6be'
  inverse-surface: '#f3f6fc'
  inverse-on-surface: '#0b0e14'
  outline: '#66738f'
  outline-variant: '#2b3447'
  surface-tint: '#f59e0b'
  primary: '#f59e0b'
  on-primary: '#11151c'
  primary-container: '#2f2416'
  on-primary-container: '#fbbf24'
  inverse-primary: '#fbbf24'
  secondary: '#38bdf8'
  on-secondary: '#062235'
  secondary-container: '#162a3a'
  on-secondary-container: '#e0f2fe'
  tertiary: '#10b981'
  on-tertiary: '#052e16'
  tertiary-container: '#112a27'
  on-tertiary-container: '#a7f3d0'
  error: '#f43f5e'
  on-error: '#ffffff'
  error-container: '#2d1823'
  on-error-container: '#fecdd3'
typography:
  display-note:
    fontFamily: Inter
    fontSize: 26px
    fontWeight: '800'
    lineHeight: 32px
    letterSpacing: -0.03em
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 24px
    letterSpacing: -0.02em
  title-sm:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 22px
    letterSpacing: -0.015em
  body-base:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0em
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '650'
    lineHeight: 14px
    letterSpacing: 0.07em
  mono-metric:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 18px
    letterSpacing: 0em
  mono-micro:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 8px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  unit: 4px
  xs: 6px
  sm: 10px
  md: 14px
  lg: 18px
  xl: 24px
  gutter: 14px
  margin-mobile: 10px
  margin-desktop: 22px
---

# Design System: FretFlow

## 1. Visual Theme & Atmosphere

FretFlow embodies a **nocturnal recording-studio aesthetic**—a calm, focused, hardware-inspired workspace modeled after high-end guitar pedals, rack-mounted tuners, and digital audio workstations. Set against a deep obsidian-navy canvas illuminated by a subtle top-center ambient spotlight, every panel feels like anodized dark aluminum with razor-thin translucent borders and softly glowing LED indicators. The mood is disciplined, tactile, and distraction-free, engineered so a guitarist can glance up from their instrument in a dimly lit practice room and immediately read note names, fret positions, and tuning pitch without visual glare.

What gives FretFlow its unmistakable warmth and craft is the deliberate contrast between **cool slate digital precision** and **organic instrument materiality**. Floating at the center of the cool dark-navy UI is a rich rosewood-and-ebony 6-string guitar neck complete with subtle wood grain, an ivory bone nut, brushed nickel-silver fret wires, mother-of-pearl inlay dots, and bronze-wound bass strings. Rather than filling the screen with decorative chrome, the interface uses purposeful, color-coded luminous accents—Warm Tube Amber for active learning and focused strings, Electric Studio Cyan for recall prompts and microphone listening, Signal Emerald for in-tune lock and correct answers, and Alert Coral for pitch drift or wrong guesses—turning every state change into immediate, musical feedback.

---

## 2. Color Palette & Roles

### Primary Foundation
Cool, blue-tinted obsidian and midnight-slate neutrals create a layered depth hierarchy without relying on heavy drop shadows.

- **Deep Studio Obsidian (`#0b0e14`)** — Base application canvas (`--bg-canvas`), paired with a radial top-center spotlight glow of **Ambient Navy Haze (`#1b2336`)** fading into the canvas.
- **Recessed Instrument Well (`#0c1018` / `#0d121b` / `#0b0f17`)** — Sunken inner containers for segmented control tracks, the tuner cents gauge card, flash/quiz readout cards, stat pills, detent slider tracks, and text inputs.
- **Midnight Slate Surface (`#121722`)** — Primary deck and panel container fill (`--bg-surface`), also used at 88% opacity with a 12px backdrop blur on the top navigation bar.
- **Elevated Rack Slate (`#181f2e`)** — Raised interactive surfaces (`--bg-surface-elevated`) for buttons, string pills, utility toggles, active segmented tabs, and fretboard string badges.
- **Hover Steel Slate (`#212a3d`)** — Interactive hover fill (`--bg-surface-hover`) for elevated controls.
- **Hairline Translucent Borders (`rgba(255, 255, 255, 0.08)` subtle / `rgba(255, 255, 255, 0.16)` strong)** — Crisp 1px structural framing (`--border-subtle`, `--border-strong`) that separates dark surfaces cleanly.

### Accent & Interactive
Each accent color carries a distinct semantic identity across modes and companion instruments, paired with translucent matching glows (`rgba(..., 0.34–0.38)`).

- **Warm Tube Amber (`#f59e0b`) & Glowing Gold (`#fbbf24`)** — Primary brand and Learn Mode accent (`--accent-amber`, `--accent-amber-bright`). Used for the primary "Start Flash" CTA, active Focus String pills, focused guitar strings, momentary flash pucks, metronome Beat 1 downbeats, flash speed sliders, and the vertical Feedback tab.
- **Studio Electric Cyan (`#38bdf8`)** — Secondary interactive and active-recall accent (`--accent-cyan`). Used for Test Mode tab dot and eyebrows, "Show '?' First" mystery pucks and recall slider, the "Start Mic" tuner CTA, detected guitar strings, "Include Open (0)" active toggle, clickable fret hover rings, and input focus rings.

### Typography & Text Hierarchy
- **Crisp Chalk White (`#f3f6fc`)** — Primary headings, active control labels, note names, and stat values (`--text-primary`).
- **Cool Studio Silver (`#9aa6be`)** — Secondary descriptions, inactive tabs/buttons, status text, and hints (`--text-secondary`).
- **Muted Slate Gray (`#66738f`)** — Uppercase section labels, fret numbers, legend copy, tick marks, and idle badges (`--text-muted`).
- **High-Contrast Dark Inks (`#11151c`, `#062235`, `#052e16`)** — Used exclusively as button and puck text on top of bright Amber, Cyan, and Emerald gradients to guarantee effortless contrast.

### Functional States
- **In-Tune Signal Emerald (`#10b981`, bright `#34d399`, tint `#a7f3d0`)** — Success and rhythm state (`--accent-emerald`). Powers the metronome Start button, normal beat pulses, correct quiz answers, the tuner's `±5¢` in-tune sweet spot, locked-in tuner badge/LEDs, and tuned-string indicator dots.
- **Alert Rose Coral (`#f43f5e`, bright `#fb7185`, tint `#fecdd3`)** — Error and far-off-pitch state (`--accent-coral`). Highlights wrong quiz guesses, error feedback banners, microphone error messages, and far flat/sharp tuner warnings.

### Instrument & Tactile Materiality (Fretboard)
- **Rosewood Neck Gradient (`#2b1d16` → `#21150f` → `#1b110c`)** — Warm, dark organic wood grain (`--wood-dark`, `--wood-mid`, `--wood-highlight`) overlaid with subtle horizontal grain lines.
- **Bone Ivory Nut (`#e8dec8`, gradient `#cfc3ab` → `#efe6d5` → `#b9ad96`)** — 9px tactile separator between the open-string zone and Fret 1 (`--nut-ivory`).
- **Nickel-Silver Fret Wire (`#b6c0cf`, gradient `#6e7785` → `#e2e8f0` → `#58606e`)** — 3.5px metallic dividers marking frets 1 through 12 (`--fret-metal`).
- **Wound Bronze & Steel Strings (`#e7d6be` → `#b59c7c` → `#63513d` wound; `#f1f5f9` → `#94a3b8` → `#475569` plain)** — Realistic string gauges that glow warm gold (`#fde68a` → `#f59e0b` → `#b45309`) when focused.
- **Mother-of-Pearl Inlays (`#f8fafc` → `#cbd5e1` → `#94a3b8` at 24% opacity)** — Subtle circular fretboard markers at frets 3, 5, 7, 9, and double dots at the 12th-fret octave.

---

## 3. Typography Rules

### Font Families
- **UI & Display Sans (`Inter`, system-ui fallback: `-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif`)** — Clean, geometric-humanist sans-serif chosen for high legibility in dense control strips and crisp rendering of musical note names (`F♯`, `B♭`).
- **Technical Monospace (`JetBrains Mono`, fallback: `'SF Mono', ui-monospace, Menlo, Consolas, monospace`)** — Used purposefully for precision data: fret numbers, string numbers, BPM readouts, cents offsets (`+3¢`), frequencies (`440 Hz`), keyboard shortcut caps (`Space`, `T`, `M`), quiz scores, and round counters. Paired with `font-variant-numeric: tabular-nums` on live readouts so numbers never jitter as values update.

### Hierarchy & Weights
| Role | Font Family | Size | Weight | Line Height / Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Note Badge** | Inter | `1.52rem–1.65rem` (24–26px) | `800` (ExtraBold) | Tight (`-0.03em`) | Big note readout in Learn Mode, Quiz target badge, Tuner note badge |
| **Brand & Section Heading** | Inter | `1.15rem` (18.4px) | `700–750` (Bold) | Tight (`-0.02em` / `-0.015em`) | Brand title (`FretFlow`), Quiz question heading, Dialog titles |
| **Readout Title** | Inter | `1.04rem` (16.6px) | `700` (Bold) | Default | Flash position title (`6th String · Fret 5`) |
| **Primary Controls & Tabs** | Inter | `0.88rem–0.95rem` (14–15px) | `600–750` (SemiBold–Bold) | Default | Mode tabs, primary/secondary buttons, chromatic answer pad buttons |
| **Body & Hints** | Inter | `0.80rem–0.90rem` (13–14.4px) | `400–550` (Regular–Medium) | Relaxed (`1.35–1.5`) | Utility buttons, hints, tips, status text, dialog copy |
| **Monospace Metrics** | JetBrains Mono | `0.76rem–0.90rem` (12–14.4px) | `650–750` (Bold) | Tabular numerals | Stats (`Score`, `Streak`), cents pill, BPM pill, cycle badge, fret pad |
| **Uppercase Micro-Labels** | Inter | `0.70rem–0.72rem` (11–11.5px) | `650–700` (SemiBold–Bold) | Wide (`0.06em–0.08em`) | Control group labels (`FOCUS STRINGS`, `NOTE SET`), deck eyebrows, stat labels |
| **Instrument Scale Marks** | JetBrains Mono | `0.65rem–0.75rem` (10.4–12px) | `500–700` | Tight (`1.0–1.1`) | Fret numbers (`0–12`), tuner scale (`−50¢` to `+50¢`), detent times (`1.0s`) |

### Spacing Principles
- **Tight display tracking, airy micro-labels**: Large headings and bold note badges tighten letter-spacing (`-0.015em` to `-0.03em`) for compact punch, while tiny uppercase control labels open up (`0.06em` to `0.08em`) in muted slate so they organize controls without competing with interactive pills.
- **Compact functional leading**: Toolbars and badges use crisp, tight line-heights (`1.0–1.2`) to keep vertical density controlled, while instructional copy and dialog paragraphs breathe at `1.35–1.5`.

---

## 4. Component Stylings

### Buttons
- **Primary Transport CTAs**: `10px` corner radius (`11px 20px` padding), diagonal `135deg` metallic-luminous gradients with dark high-contrast ink and a soft colored glow shadow:
  - *Learn Flash*: Amber gradient (`#fbbf24` → `#f59e0b`), `#11151c` text, amber glow.
  - *Tuner Mic*: Cyan gradient (`#38bdf8` → `#0284c7`), `#062235` text, cyan glow.
  - *Metronome Start*: Emerald gradient (`#34d399` → `#10b981`), `#052e16` text, emerald glow.
  - *Running / Active Stop State*: All three shift to a cool neutral slate gradient (`#334155` → `#1e293b`) with `#f8fafc` text and no glow, signaling an active running process that can be paused/stopped.
  - *Hover*: Subtle `-1px` vertical lift and intensified glow (`0.12s–0.15s ease`).
  - *Key Hints*: Embedded `<kbd>` pills (`5px` radius, `JetBrains Mono`, translucent dark pill) hidden automatically on coarse-pointer touch devices.
- **Secondary Buttons**: `10px` radius (`8px` for `.compact`), `--bg-surface-elevated` fill, `--border-strong` 1px border, `--text-primary` label. Hover transitions to `--bg-surface-hover` with brighter border (`rgba(255,255,255,0.28)`).
- **Ghost Buttons**: `8px` radius, transparent background, `--text-secondary` text; hover reveals a `rgba(255,255,255,0.06)` tint.
- **Utility Toggle Buttons (Topbar)**: `8px` radius (`7px 12px`), elevated slate surface with 16px stroke icons. Active states tint with amber (Peek/Sound), cyan (Tuner listening), or emerald (Metronome running / Tuner in tune), revealing a live 7px glowing status LED dot.

### Cards & Companion Strips
- **Primary Decks (`.topbar`, `.control-strip`, `.fretboard-stage`, `.mode-deck`)**: `16px` corner radius (`12px` on mobile), `--bg-surface` fill, 1px `--border-subtle` hairline border, generous `12px 18px` to `16px 18px` padding. Flat by default—depth is signaled via surface tone contrast rather than heavy shadows.
- **Companion Strips (`.tuner-strip`, `.metronome-strip`)**: Collapsible top-level drawers with a subtle vertical surface gradient (`rgba(24,31,46,0.94)` → `--bg-surface`), accented 1px borders (cyan for Tuner, shifting to emerald with an outer glow when in tune; amber for Metronome), and elevated shadow (`0 8px 24px rgba(0,0,0,0.3)`).
- **Nested Readout Cards (`.flash-readout-card`, `.quiz-prompt-card`, `.tuner-gauge-card`)**: `12px` corner radius, recessed `#0c1018` / `#0d121b` fill with 1px `--border-subtle` border, creating a clear "screen inside a chassis" effect.
- **Native Dialogs (`.app-dialog`)**: Centered modal (`max-width: 26rem`, `16px` radius, `20px` padding) with `--border-strong`, deep shadow (`0 16px 48px rgba(0,0,0,0.45)`), and a `rgba(0,0,0,0.65)` backdrop scrim.

### Navigation
- **Mode Switcher (`.mode-tabs`)**: Recessed pill-well (`#0c1018`, `12px` radius, `4px` padding) housing `Learn Mode` and `Test Mode` tabs (`9px` radius). Each tab features an 8px glowing semantic dot (Amber for Learn, Cyan for Test). The active tab elevates to `--bg-surface-elevated` with a subtle top inner highlight (`inset 0 1px 0 rgba(255,255,255,0.08)`).
- **Segmented Mini Controls (`.segmented-mini`)**: Compact recessed wells (`9px` radius, `3px` padding) for Note Set, Accidentals, Prompt Type, Tuning Mode, and Time Signature, with `6px` inner active buttons.
- **Floating Feedback Tab (`.feedback-tab`)**: Pinned vertically (`writing-mode: vertical-rl`) to the right viewport edge with an amber border and text; gracefully repositions inline horizontally at the bottom on mobile (`≤640px`) so it never obscures content.

### Inputs, Sliders & Forms
- **Detent Range Sliders (Flash Speed & Show '?' First)**: Nested inside a `#0c1018` `10px`-radius container with custom 6px pill tracks filled via dynamic CSS gradient (`--fill-pct`), vertical tick marks that light up as passed/active, 18px glowing circular thumbs (22px on touch devices) with `grab`/`grabbing` cursors, and clickable two-line preset labels underneath (`Relaxed 5s` → `Blitz .65s`).
- **Inline Toggle Switch (`.inline-switch-btn`)**: 30×17px pill track with a 12px circular thumb that springs right (`cubic-bezier(0.2, 0.9, 0.3, 1.1)`) and glows cyan when active.
- **Quick-Type Inputs (`.quick-type-input`)**: `8px` radius, `#0b0f17` recessed well, `1px` `--border-strong`, `JetBrains Mono` text (`0.84rem`, scaling to `1rem` on mobile to prevent iOS zoom), focusing cleanly to `--accent-cyan`.

### Domain-Specific Components
- **6-String Tapered Fretboard (`.fretboard-wood`)**: A 14-column CSS Grid (`84px` open-string zone, `9px` ivory nut, and 12 realistically tapered fret columns from `1.24fr` down to `0.86fr`). Strings render at accurate visual gauges (`--string-thickness`), with dimmed non-focused strings at `0.42` opacity and focused strings washed in warm amber. Circular `31px` **Note Pucks** pop in with a spring scale (`cubic-bezier(0.2, 0.9, 0.3, 1.15)`) in 5 semantic styles: Ghost Peek (dark translucent), Amber Flash, Pulsing Cyan Mystery `?` (`targetPulse` keyframe), Emerald Correct, and Coral Wrong.
- **Studio Cents Tuner Gauge (`.tuner-gauge-card`)**: Displays `♭ FLAT` and `SHARP ♯` flanking cues, a central note badge with octave subscript, monospace cents pill & frequency readout, and a `24px`-tall horizontal meter track featuring major/minor tick marks, a dashed emerald `±5¢` sweet spot, dynamic center-out fill bar, and a `6px` glowing vertical needle.
- **Metronome Beat Dots (`.metro-beat-dots`)**: Row of `32px` circular numbered pads (`#0c1018` recessed) that scale-pop (`metroBeatPop`) on each tick—Amber for Beat 1 downbeats, Cyan for Beat 4 secondary accents in `6/8`, and Emerald for regular beats.

---

## 5. Layout Principles

### Grid & Structure
- **Centered Studio Rack Shell (`.app-shell`)**: Single vertical flex stack constrained to `max-width: 1320px`, centered with `16px 22px 28px` desktop padding and a disciplined `14px` vertical gap between decks.
- **Multi-Column Deck Grids**:
  - *Tuner Strip*: 3-column asymmetric grid (`minmax(215px, 0.78fr) minmax(320px, 1.35fr) minmax(300px, 1.05fr)`) prioritizing the center cents gauge.
  - *Learn Mode*: 2-column split (`minmax(290px, 0.95fr) minmax(340px, 1.35fr)`) pairing the readout card on the left with transport and detent sliders on the right.
  - *Settings Row*: Fluid `repeat(auto-fit, minmax(min(100%, 280px), 1fr))` grid for side-by-side sliders.
  - *Fretboard*: Full-width horizontal stage inside an `overflow-x: auto` scroll wrapper (`min-width: 650px` desktop, `580px` mobile) so fret proportions remain authentic on every viewport.

### Whitespace Strategy
- **4px Base Rhythm**: Spacing scales cleanly across `4px`, `6px`, `8px`, `10px`, `12px`, `14px`, `16px`, `18px`, and `22px`.
- **Dense-but-Breathable Instrument Ergonomics**: Controls are grouped tightly inside their parent decks (`6px–10px` internal gaps) with crisp `1px × 36px` vertical dividers separating logical control clusters, while `14px` outer gaps cleanly isolate the top bar, companion strips, filters, fretboard, and mode deck.

### Alignment & Visual Balance
- **Horizontal Scanning & Centered Focal Anchors**: Topbars and control strips use `space-between` horizontal alignment to anchor branding/primary actions on the left and utilities/filters on the right. Inside readout cards, a bold `72×72px` square note badge anchors the left side while status titles and progress bars balance the right.
- **Symmetry in Precision Instruments**: The tuner cents gauge is strictly center-balanced around `0¢` with mirrored flat/sharp cues, while the fretboard frames its dark wood neck with mirrored top and bottom monospace fret-number rows.

### Responsive Behavior & Touch
Desktop-first media queries progressively adapt the rack layout for tablets and phones:
- **`≤1060px` (Compact Desktop / Tablet Landscape)**: Tuner strip shifts to a 2-column grid with the cents gauge spanning full width (`grid-column: 1 / -1; order: -1`) at the top.
- **`≤900px` (Tablet Portrait)**: Topbar wraps cleanly; Tuner strip and Learn grid collapse to single-column stacks; vertical control dividers hide; Quiz prompt card stacks vertically.
- **`≤640px` (Mobile Phone)**: Outer shell tightens to `10px` margins and `10px` gaps; deck radii step down from `16px` to `12px`; Mode tabs become a 2-column full-width grid; Topbar utility buttons arrange into a 6-column grid (Tuner and Metronome span 3 cols each on row 1; Peek, Sound, Help span 2 cols each on row 2); String pills, Quiz stats (4-column grid), and Note/Fret answer pads switch to balanced multi-column grids; Floating feedback tab moves inline at the bottom.
- **Touch Ergonomics (`≤640px` & `(hover: none) and (pointer: coarse)`)**: Interactive buttons enforce `38px–44px` minimum heights, fretboard string rows increase from `44px` to `46px`, range slider thumbs expand from `18px` to `22px`, and desktop keyboard shortcut hints (`<kbd>`) are automatically hidden.

---

## 6. Design System Notes for Stitch Generation

### Language to Use
Describe interfaces in this design system as a **dark studio hardware interface**, **nocturnal musician's workbench**, or **modern DAW / guitar pedal UI**. Emphasize **anodized midnight-slate panels**, **recessed dark instrument wells**, **hairline translucent borders**, **soft LED glow indicators**, **tactile rosewood-and-nickel guitar materiality**, and **tabular monospace precision metrics**. Avoid generic bright SaaS gradients, pure `#000000` flat blacks, or heavy Material drop shadows.

### Color References
- **Canvas & Surfaces**: Deep Studio Obsidian (`#0b0e14`) with a subtle Ambient Navy Haze (`#1b2336`) radial top glow; Midnight Slate (`#121722`) panels; Elevated Rack Slate (`#181f2e`) controls; Recessed Instrument Well (`#0c1018`) tracks and readout cards.
- **Accents**: Warm Tube Amber (`#f59e0b` / `#fbbf24`) for primary focus and Learn Mode; Studio Electric Cyan (`#38bdf8`) for recall prompts, Test Mode, and tuner listening; Signal Emerald (`#10b981` / `#34d399`) for in-tune lock, metronome, and correct answers; Alert Coral (`#f43f5e`) for errors and far-off pitch.
- **Text**: Crisp Chalk White (`#f3f6fc`), Cool Studio Silver (`#9aa6be`), and Muted Slate (`#66738f`).
- **Instrument Materials**: Rosewood Neck (`#2b1d16` to `#1b110c`), Ivory Nut (`#e8dec8`), Nickel-Silver Frets (`#b6c0cf`).

### Component Prompts
- **Top Navigation & Companion Strip**: *"Design a dark recording-studio web app topbar on Midnight Slate (`#121722`) with a 1px subtle translucent border and 16px rounded corners. Left: minimalist amber-outlined fretboard icon and bold 'FretFlow' title in Inter. Center: recessed obsidian segmented pill (`#0c1018`) toggling between 'Learn Mode' (glowing amber dot) and 'Test Mode' (glowing cyan dot). Right: compact elevated slate (`#181f2e`) utility buttons for Tuner, Metronome, Peek Notes, Sound On, and Help, with tiny glowing status LEDs when active."*
- **Interactive 6-String Fretboard Stage**: *"Create a horizontal 6-string guitar fretboard deck inside a Midnight Slate (`#121722`) card. Render a realistic dark rosewood neck (`#2b1d16` to `#1b110c`) with subtle horizontal grain, a 9px bone-ivory nut (`#e8dec8`), 12 realistically tapered frets separated by metallic nickel-silver wires (`#b6c0cf`), and subtle mother-of-pearl inlay dots at frets 3, 5, 7, 9, and double dots at 12. Highlight the focused string in warm glowing amber (`#f59e0b`) with a circular golden note puck (`F#`) while dimming inactive strings, flanked by top and bottom JetBrains Mono fret numbers."*
- **Studio Chromatic Tuner Bar**: *"Design a collapsible 3-column studio guitar tuner strip in dark slate (`#181f2e` to `#121722`) with a thin cyan border. Left: cyan gradient 'Start Mic' CTA button with dark ink text and a slim horizontal mic input level bar. Center: recessed `#0c1018` cents gauge card showing a bold central note badge (`E2`), tabular monospace cents pill (`+2¢`), flanking `♭ FLAT` and `SHARP ♯` cues, and a horizontal tick-marked meter track with a dashed emerald `±5¢` sweet spot and glowing vertical needle. Right: Standard/Chromatic toggle and a 6-button row of open-string reference pads (`6E` to `1e`)."*

### Incremental Iteration
- Keep **semantic color separation strict**: reserve Amber for focus/flash/downbeat, Cyan for recall/quiz/mic, Emerald for in-tune/correct/rhythm, and Coral for error/off-pitch.
- Preserve **surface hierarchy** by placing interactive controls on Elevated Rack Slate (`#181f2e`) and data displays/tracks inside Recessed Instrument Wells (`#0c1018`) on top of Midnight Slate (`#121722`) decks.
- When designing mobile screens (`≤640px`), stack multi-column decks cleanly, promote the tuner cents gauge above its transport controls, enforce `44px` minimum touch targets on answer pads and transport buttons, and omit desktop `<kbd>` shortcut hints.
