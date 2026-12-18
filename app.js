import {
  PITCH_CLASSES,
  STRINGS,
  STRINGS_LOW_TO_HIGH,
  MAX_FRET,
  INLAY_SINGLE_FRETS,
  INLAY_DOUBLE_FRETS,
  getNoteAt,
  formatPitchClass,
  formatNote,
  getMatchingFretsOnString,
  buildNotePool,
  parseNoteInput,
  ShuffledDeck,
  OPEN_STRING_TARGETS,
  TUNER_A4_HZ,
  createYinWorkBuffers,
  detectPitchYin,
  analyzeTunerPitch,
  TunerPitchSmoother,
} from './theory.js';
import { guitarAudio } from './audio.js';

const STORAGE_KEY = 'fretflow_prefs_v1';
const ALL_STRING_NUMBERS = STRINGS_LOW_TO_HIGH.map((str) => str.number);

// Logarithmic slider scales: slow/long on left (t=0) down to fast/short on right (t=1000)
const SPEED_MAX_MS = 5000;
const SPEED_MIN_MS = 650;

const THINK_MAX_MS = 5000;
const THINK_MIN_MS = 400;

const SLIDER_SNAP_RADIUS_T = 26;

const METRO_MIN_BPM = 40;
const METRO_MAX_BPM = 240;
const METRO_DEFAULT_BPM = 100;
const METRO_LOOKAHEAD_MS = 25;
const METRO_SCHEDULE_AHEAD_SEC = 0.1;
const METRO_TAP_RESET_MS = 2200;
const METRO_MAX_TAP_SAMPLES = 5;

const TIME_SIGNATURES = {
  '2/4': { beats: 2 },
  '3/4': { beats: 3 },
  '4/4': { beats: 4 },
  '6/8': { beats: 6 },
};

const TUNER_ANALYZE_INTERVAL_MS = 28;
const TUNER_HOLD_READING_MS = 1200;
const TUNER_TUNED_LATCH_MS = 550;

function clampBpm(bpm) {
  return Math.min(METRO_MAX_BPM, Math.max(METRO_MIN_BPM, Math.round(bpm)));
}

function getTempoMarking(bpm) {
  if (bpm < 60) return 'Largo';
  if (bpm < 76) return 'Adagio';
  if (bpm < 96) return 'Andante';
  if (bpm < 120) return 'Moderato';
  if (bpm < 156) return 'Allegro';
  if (bpm < 176) return 'Vivace';
  return 'Presto';
}

function getBeatAccentLevel(beatIndex, timeSignature) {
  if (beatIndex === 0) return 'strong';
  if (timeSignature === '6/8' && beatIndex === 3) return 'medium';
  return 'normal';
}

function msToLogSliderT(ms, maxMs, minMs) {
  const clamped = Math.min(maxMs, Math.max(minMs, ms));
  const ratio = Math.log(clamped / maxMs) / Math.log(minMs / maxMs);
  return Math.round(1000 * ratio);
}

function logSliderTToMs(t, maxMs, minMs) {
  if (t <= 0) return maxMs;
  if (t >= 1000) return minMs;
  const raw = maxMs * Math.pow(minMs / maxMs, t / 1000);
  const rounded = Math.round(raw / 50) * 50;
  return Math.min(maxMs, Math.max(minMs, rounded));
}

function formatDurationSeconds(ms) {
  const sec = ms / 1000;
  return ms % 100 === 0 ? `${sec.toFixed(1)}s` : `${sec.toFixed(2)}s`;
}

const SPEED_DETENTS = [
  { id: 'relaxed', label: 'Relaxed', shortSec: '5s',    ms: 5000 },
  { id: 'slow',    label: 'Slow',    shortSec: '3s',    ms: 3000 },
  { id: 'medium',  label: 'Medium',  shortSec: '1.7s',  ms: 1700 },
  { id: 'fast',    label: 'Fast',    shortSec: '1s',    ms: 1000 },
  { id: 'blitz',   label: 'Blitz',   shortSec: '.65s',  ms: 650 },
].map((d) => ({ ...d, t: msToLogSliderT(d.ms, SPEED_MAX_MS, SPEED_MIN_MS) }));

const THINK_DETENTS = [
  { id: 'relaxed', label: 'Relaxed', shortSec: '5s',   ms: 5000 },
  { id: 'slow',    label: 'Slow',    shortSec: '2.5s', ms: 2500 },
  { id: 'medium',  label: 'Medium',  shortSec: '1.5s', ms: 1500 },
  { id: 'fast',    label: 'Fast',    shortSec: '.8s',  ms: 800 },
  { id: 'blitz',   label: 'Blitz',   shortSec: '.4s',  ms: 400 },
].map((d) => ({ ...d, t: msToLogSliderT(d.ms, THINK_MAX_MS, THINK_MIN_MS) }));

let activePointerSlider = null;

const ORDINALS = {
  1: '1st',
  2: '2nd',
  3: '3rd',
  4: '4th',
  5: '5th',
  6: '6th',
};

const state = {
  mode: 'learn', // 'learn' | 'test'
  selectedStrings: new Set([6]),
  noteFilter: 'all', // 'all' | 'naturals' | 'accidentals' | 'markers'
  accidentalStyle: 'sharp', // 'sharp' | 'flat' | 'both'
  includeOpen: false,
  peekNotes: false,
  soundEnabled: true,
  hasSeenWelcome: false,

  // Learn mode state
  learn: {
    isRunning: false,
    flashDurationMs: 1000,
    gapDurationMs: 360,
    mysteryDurationMs: 2500,
    thinkFirst: true,
    deck: new ShuffledDeck([]),
    activeNote: null,
    phase: 'idle', // 'idle' | 'mystery' | 'revealed' | 'gap' | 'explore'
    round: 1,
    indexInRound: 0,
    totalInRound: 0,
    timerId: null,
  },

  // Test mode state
  test: {
    quizType: 'mixed', // 'mixed' | 'fret-to-note' | 'note-to-fret'
    deck: new ShuffledDeck([]),
    currentQuestion: null,
    autoNextTimerId: null,
    stats: {
      correct: 0,
      total: 0,
      streak: 0,
      bestStreak: 0,
    },
  },

  // Global metronome state
  metronome: {
    panelOpen: false,
    isRunning: false,
    bpm: METRO_DEFAULT_BPM,
    timeSignature: '4/4', // '2/4' | '3/4' | '4/4' | '6/8'
    clockSource: null,
    activeBeatIndex: -1,
    nextBeatIndex: 0,
    nextBeatTime: 0,
    lastScheduledBeatTime: null,
    schedulerTimerId: null,
    rafId: null,
    ledClearTimerId: null,
    visualQueue: [],
    tapTimestamps: [],
    tapResetTimerId: null,
    tapFlashTimerId: null,
  },

  // Global guitar tuner state
  tuner: {
    panelOpen: false,
    isListening: false,
    isStarting: false,
    tuningMode: 'guitar', // 'guitar' | 'chromatic'
    lockedString: null, // null (Auto) or 1..6 in 'guitar' mode
    referencePreview: null, // target shown while playing reference tone with mic off
    referenceTimerId: null,
    tunedStrings: new Set(),
    inTuneCandidateString: null,
    inTuneSinceMs: 0,
    reading: null,
    lastReadingAtMs: 0,
    isHoldingReading: false,
    inputLevel: 0,
    errorMsg: null,
    statusOverrideMsg: null,
    statusOverrideTimerId: null,
    rafId: null,
    lastAnalyzeAtMs: 0,
    workBuffers: createYinWorkBuffers(4096),
    smoother: new TunerPitchSmoother(),
  },
};

// DOM registry for fretboard elements: cellMap[`${stringNum}:${fret}`] -> { cell, puck }
const cellMap = new Map();
const stringRowMap = new Map();
const stringBadgeMap = new Map();

// Cached DOM references
const dom = {};

function cacheDom() {
  dom.tabLearn = document.getElementById('tab-learn');
  dom.tabTest = document.getElementById('tab-test');
  dom.btnTuner = document.getElementById('btn-tuner');
  dom.tunerTopLed = document.getElementById('tuner-top-led');
  dom.tunerTopLabel = document.getElementById('tuner-top-label');
  dom.btnMetronome = document.getElementById('btn-metronome');
  dom.metroTopLed = document.getElementById('metro-top-led');
  dom.metroTopLabel = document.getElementById('metro-top-label');
  dom.btnPeek = document.getElementById('btn-peek');
  dom.peekLabel = document.getElementById('peek-label');
  dom.btnSound = document.getElementById('btn-sound');
  dom.soundLabel = document.getElementById('sound-label');
  dom.btnHelp = document.getElementById('btn-help');
  dom.welcomeDialog = document.getElementById('welcome-dialog');
  dom.btnFeedback = document.getElementById('btn-feedback');
  dom.feedbackDialog = document.getElementById('feedback-dialog');

  // Guitar tuner companion bar
  dom.tunerPanel = document.getElementById('tuner-panel');
  dom.btnTunerToggle = document.getElementById('btn-tuner-toggle');
  dom.tunerToggleIcon = document.getElementById('tuner-toggle-icon');
  dom.tunerToggleText = document.getElementById('tuner-toggle-text');
  dom.tunerLevelFill = document.getElementById('tuner-level-fill');
  dom.tunerStatusText = document.getElementById('tuner-status-text');
  dom.tunerGaugeCard = document.getElementById('tuner-gauge-card');
  dom.tunerFlatCue = document.getElementById('tuner-flat-cue');
  dom.tunerSharpCue = document.getElementById('tuner-sharp-cue');
  dom.tunerNoteBadge = document.getElementById('tuner-note-badge');
  dom.tunerNoteName = document.getElementById('tuner-note-name');
  dom.tunerNoteOctave = document.getElementById('tuner-note-octave');
  dom.tunerCentsPill = document.getElementById('tuner-cents-pill');
  dom.tunerFreqText = document.getElementById('tuner-freq-text');
  dom.tunerMeterTicks = document.getElementById('tuner-meter-ticks');
  dom.tunerMeterFill = document.getElementById('tuner-meter-fill');
  dom.tunerMeterNeedle = document.getElementById('tuner-meter-needle');
  dom.tunerModeGroup = document.getElementById('tuner-mode-group');
  dom.btnTunerAuto = document.getElementById('btn-tuner-auto');
  dom.tunerStringsLabel = document.getElementById('tuner-strings-label');
  dom.tunerToneHint = document.getElementById('tuner-tone-hint');
  dom.tunerStringsRow = document.getElementById('tuner-strings-row');

  // Metronome companion bar
  dom.metronomePanel = document.getElementById('metronome-panel');
  dom.btnMetroToggle = document.getElementById('btn-metro-toggle');
  dom.metroToggleIcon = document.getElementById('metro-toggle-icon');
  dom.metroToggleText = document.getElementById('metro-toggle-text');
  dom.metroBeatDots = document.getElementById('metro-beat-dots');
  dom.metroBpmReadout = document.getElementById('metro-bpm-readout');
  dom.btnBpmDown = document.getElementById('btn-bpm-down');
  dom.btnBpmUp = document.getElementById('btn-bpm-up');
  dom.metroBpmSlider = document.getElementById('metro-bpm-slider');
  dom.btnTapTempo = document.getElementById('btn-tap-tempo');
  dom.metroTimeSigGroup = document.getElementById('metro-timesig-group');

  dom.stringSelector = document.getElementById('string-selector');
  dom.noteFilterGroup = document.getElementById('note-filter-group');
  dom.accidentalStyleGroup = document.getElementById('accidental-style-group');
  dom.btnIncludeOpen = document.getElementById('btn-include-open');

  dom.activeStringBadge = document.getElementById('active-string-badge');
  dom.fretboardHint = document.getElementById('fretboard-hint');
  dom.fretNumbersTop = document.getElementById('fret-numbers-top');
  dom.fretNumbersBottom = document.getElementById('fret-numbers-bottom');
  dom.fretColumnsLayer = document.getElementById('fret-columns-layer');
  dom.stringsLayer = document.getElementById('strings-layer');

  // Learn panel
  dom.learnPanel = document.getElementById('learn-panel');
  dom.learnCycleBadge = document.getElementById('learn-cycle-badge');
  dom.learnBigNote = document.getElementById('learn-big-note');
  dom.learnPosTitle = document.getElementById('learn-position-title');
  dom.learnPosSub = document.getElementById('learn-position-sub');
  dom.learnTimerBar = document.getElementById('learn-timer-bar');
  dom.btnLearnToggle = document.getElementById('btn-learn-toggle');
  dom.learnToggleIcon = document.getElementById('learn-toggle-icon');
  dom.learnToggleText = document.getElementById('learn-toggle-text');
  dom.btnLearnStep = document.getElementById('btn-learn-step');
  dom.speedSlider = document.getElementById('speed-slider');
  dom.speedReadout = document.getElementById('speed-readout');
  dom.speedDetentTicks = document.getElementById('speed-detent-ticks');
  dom.speedDetentLabels = document.getElementById('speed-detent-labels');

  dom.recallSliderBlock = document.getElementById('recall-slider-block');
  dom.btnThinkFirst = document.getElementById('btn-think-first');
  dom.thinkSlider = document.getElementById('think-slider');
  dom.thinkReadout = document.getElementById('think-readout');
  dom.thinkDetentTicks = document.getElementById('think-detent-ticks');
  dom.thinkDetentLabels = document.getElementById('think-detent-labels');

  // Test panel
  dom.testPanel = document.getElementById('test-panel');
  dom.quizTypeGroup = document.getElementById('quiz-type-group');
  dom.statScore = document.getElementById('stat-score');
  dom.statAccuracy = document.getElementById('stat-accuracy');
  dom.statStreak = document.getElementById('stat-streak');
  dom.statBest = document.getElementById('stat-best');
  dom.btnResetStats = document.getElementById('btn-reset-stats');

  dom.quizTargetBadge = document.getElementById('quiz-target-badge');
  dom.quizDirectionTag = document.getElementById('quiz-direction-tag');
  dom.quizQuestionText = document.getElementById('quiz-question-text');
  dom.quizSubHint = document.getElementById('quiz-sub-hint');
  dom.btnReplayTone = document.getElementById('btn-replay-tone');
  dom.btnSkipQuestion = document.getElementById('btn-skip-question');

  dom.quizFeedback = document.getElementById('quiz-feedback');
  dom.quizFeedbackText = document.getElementById('quiz-feedback-text');
  dom.btnNextQuestion = document.getElementById('btn-next-question');

  dom.answerPadNotes = document.getElementById('answer-pad-notes');
  dom.noteButtonsAccidentals = document.getElementById('note-buttons-accidentals');
  dom.noteButtonsNaturals = document.getElementById('note-buttons-naturals');
  dom.noteTypeForm = document.getElementById('note-type-form');
  dom.noteTypeInput = document.getElementById('note-type-input');

  dom.answerPadFrets = document.getElementById('answer-pad-frets');
  dom.fretButtonsRow = document.getElementById('fret-buttons-row');
  dom.fretTypeForm = document.getElementById('fret-type-form');
  dom.fretTypeInput = document.getElementById('fret-type-input');
}

/* ================= PERSISTENCE ================= */

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.selectedStrings)) {
      state.selectedStrings = new Set(
        ALL_STRING_NUMBERS.filter((num) => saved.selectedStrings.includes(num))
      );
    } else if (saved.selectedString === 'all') {
      state.selectedStrings = new Set(ALL_STRING_NUMBERS);
    } else if (ALL_STRING_NUMBERS.includes(Number(saved.selectedString))) {
      state.selectedStrings = new Set([Number(saved.selectedString)]);
    }
    if (['all', 'naturals', 'accidentals', 'markers'].includes(saved.noteFilter)) {
      state.noteFilter = saved.noteFilter;
    }
    if (['sharp', 'flat', 'both'].includes(saved.accidentalStyle)) {
      state.accidentalStyle = saved.accidentalStyle;
    }
    if (typeof saved.includeOpen === 'boolean') {
      state.includeOpen = saved.includeOpen;
    }
    if (typeof saved.soundEnabled === 'boolean') {
      state.soundEnabled = saved.soundEnabled;
      guitarAudio.setEnabled(state.soundEnabled);
    }
    if (typeof saved.flashDurationMs === 'number') {
      state.learn.flashDurationMs = Math.min(
        SPEED_MAX_MS,
        Math.max(SPEED_MIN_MS, saved.flashDurationMs)
      );
    }
    if (typeof saved.thinkFirst === 'boolean') {
      state.learn.thinkFirst = saved.thinkFirst;
    }
    if (typeof saved.mysteryDurationMs === 'number') {
      state.learn.mysteryDurationMs = Math.min(
        THINK_MAX_MS,
        Math.max(THINK_MIN_MS, saved.mysteryDurationMs)
      );
    }
    if (['mixed', 'fret-to-note', 'note-to-fret'].includes(saved.quizType)) {
      state.test.quizType = saved.quizType;
    }
    if (typeof saved.bestStreak === 'number') {
      state.test.stats.bestStreak = saved.bestStreak;
    }
    if (typeof saved.metroBpm === 'number' && Number.isFinite(saved.metroBpm)) {
      state.metronome.bpm = clampBpm(saved.metroBpm);
    }
    if (typeof saved.metroTimeSig === 'string' && saved.metroTimeSig in TIME_SIGNATURES) {
      state.metronome.timeSignature = saved.metroTimeSig;
    }
    if (typeof saved.metroPanelOpen === 'boolean') {
      state.metronome.panelOpen = saved.metroPanelOpen;
    }
    if (typeof saved.tunerPanelOpen === 'boolean') {
      state.tuner.panelOpen = saved.tunerPanelOpen;
    }
    if (['guitar', 'chromatic'].includes(saved.tunerMode)) {
      state.tuner.tuningMode = saved.tunerMode;
    }
    // Preferences saved before the welcome dialog indicate a returning user.
    state.hasSeenWelcome = saved.hasSeenWelcome !== false;
  } catch {
    // Ignore storage read issues
  }
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        selectedStrings: [...state.selectedStrings],
        noteFilter: state.noteFilter,
        accidentalStyle: state.accidentalStyle,
        includeOpen: state.includeOpen,
        soundEnabled: state.soundEnabled,
        flashDurationMs: state.learn.flashDurationMs,
        thinkFirst: state.learn.thinkFirst,
        mysteryDurationMs: state.learn.mysteryDurationMs,
        quizType: state.test.quizType,
        bestStreak: state.test.stats.bestStreak,
        metroBpm: state.metronome.bpm,
        metroTimeSig: state.metronome.timeSignature,
        metroPanelOpen: state.metronome.panelOpen,
        tunerPanelOpen: state.tuner.panelOpen,
        tunerMode: state.tuner.tuningMode,
        hasSeenWelcome: state.hasSeenWelcome,
      })
    );
  } catch {
    // Ignore storage write issues
  }
}

/* ================= BUILD STATIC / DYNAMIC UI ================= */

function buildStringSelector() {
  dom.stringSelector.innerHTML = '';

  for (const str of STRINGS_LOW_TO_HIGH) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'string-pill';
    btn.dataset.string = String(str.number);
    btn.innerHTML = `<span class="str-num">${str.number}</span><span>${str.number === 6 ? 'Low E' : str.number === 1 ? 'High e' : str.shortName}</span>`;
    btn.addEventListener('click', () => toggleString(str.number));
    dom.stringSelector.appendChild(btn);
  }

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'string-pill';
  allBtn.dataset.string = 'all';
  allBtn.innerHTML = `<span class="str-num">1–6</span><span>All 6 Strings</span>`;
  allBtn.addEventListener('click', () => {
    if (state.selectedStrings.size === STRINGS.length) return;
    state.selectedStrings = new Set(ALL_STRING_NUMBERS);
    saveState();
    applyPoolChange();
  });
  dom.stringSelector.appendChild(allBtn);
}

function buildFretboard() {
  // 1. Fret numbers rows (top & bottom)
  for (const rowEl of [dom.fretNumbersTop, dom.fretNumbersBottom]) {
    rowEl.innerHTML = '';
    rowEl.classList.add('fret-grid-template');

    const openNum = document.createElement('div');
    openNum.className = 'fret-num-cell';
    openNum.textContent = 'String / 0';
    rowEl.appendChild(openNum);

    const nutGap = document.createElement('div');
    nutGap.className = 'fret-num-cell';
    rowEl.appendChild(nutGap);

    for (let fret = 1; fret <= MAX_FRET; fret++) {
      const cell = document.createElement('div');
      cell.className = 'fret-num-cell';
      if (INLAY_SINGLE_FRETS.includes(fret)) cell.classList.add('marker');
      if (INLAY_DOUBLE_FRETS.includes(fret)) cell.classList.add('octave');
      cell.textContent = String(fret);
      rowEl.appendChild(cell);
    }
  }

  // 2. Background fret columns, nut, and pearl inlay dots
  dom.fretColumnsLayer.innerHTML = '';
  dom.fretColumnsLayer.classList.add('fret-grid-template');

  const openBg = document.createElement('div');
  openBg.className = 'open-zone-bg';
  dom.fretColumnsLayer.appendChild(openBg);

  const nutBar = document.createElement('div');
  nutBar.className = 'nut-bar';
  dom.fretColumnsLayer.appendChild(nutBar);

  for (let fret = 1; fret <= MAX_FRET; fret++) {
    const fretBg = document.createElement('div');
    fretBg.className = 'fret-space-bg';

    if (INLAY_SINGLE_FRETS.includes(fret)) {
      const dot = document.createElement('span');
      dot.className = 'inlay-dot single';
      fretBg.appendChild(dot);
    } else if (INLAY_DOUBLE_FRETS.includes(fret)) {
      const topDot = document.createElement('span');
      topDot.className = 'inlay-dot double-top';
      const botDot = document.createElement('span');
      botDot.className = 'inlay-dot double-bottom';
      fretBg.appendChild(topDot);
      fretBg.appendChild(botDot);
    }

    dom.fretColumnsLayer.appendChild(fretBg);
  }

  // 3. Six horizontal guitar strings (1st High e at top -> 6th Low E at bottom)
  dom.stringsLayer.innerHTML = '';
  cellMap.clear();
  stringRowMap.clear();
  stringBadgeMap.clear();

  for (const str of STRINGS) {
    const row = document.createElement('div');
    row.className = 'string-row fret-grid-template';
    row.dataset.stringNumber = String(str.number);

    // Physical string wire element
    const wire = document.createElement('div');
    wire.className = `string-wire${str.wound ? ' wound' : ''}`;
    wire.style.setProperty('--string-thickness', `${str.thickness}px`);
    row.appendChild(wire);

    // Col 1: String selector badge + Open String (Fret 0) cell
    const openContainer = document.createElement('div');
    openContainer.className = 'open-string-cell';

    const badgeBtn = document.createElement('button');
    badgeBtn.type = 'button';
    badgeBtn.className = 'string-badge-btn';
    badgeBtn.title = `Toggle string ${str.number} for practice`;
    badgeBtn.textContent = String(str.number);
    badgeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleString(str.number);
    });
    stringBadgeMap.set(str.number, badgeBtn);
    openContainer.appendChild(badgeBtn);

    const openFretCell = createFretCell(str.number, 0, true);
    openContainer.appendChild(openFretCell);
    row.appendChild(openContainer);

    // Col 2: Nut spacer
    const nutSpacer = document.createElement('div');
    nutSpacer.className = 'nut-spacer-cell';
    row.appendChild(nutSpacer);

    // Cols 3..14: Frets 1..12
    for (let fret = 1; fret <= MAX_FRET; fret++) {
      const cell = createFretCell(str.number, fret, false);
      row.appendChild(cell);
    }

    stringRowMap.set(str.number, row);
    dom.stringsLayer.appendChild(row);
  }
}

function createFretCell(stringNumber, fret, isOpenCell) {
  const cell = document.createElement('div');
  cell.className = `fret-cell${isOpenCell ? ' open-fret-target' : ''}`;
  cell.dataset.string = String(stringNumber);
  cell.dataset.fret = String(fret);

  const puck = document.createElement('div');
  puck.className = 'note-puck';
  cell.appendChild(puck);

  cell.addEventListener('click', () => handleFretboardCellClick(stringNumber, fret));

  cellMap.set(`${stringNumber}:${fret}`, { cell, puck });
  return cell;
}

function buildAnswerPads() {
  // Note answer buttons (accidentals row + naturals row)
  dom.noteButtonsAccidentals.innerHTML = '';
  dom.noteButtonsNaturals.innerHTML = '';

  for (const pitch of PITCH_CLASSES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `answer-btn ${pitch.isNatural ? 'natural-btn' : 'accidental-btn'}`;
    btn.dataset.pc = String(pitch.pc);
    btn.textContent = formatPitchClass(pitch.pc, state.accidentalStyle);
    btn.addEventListener('click', () => submitNoteAnswer(pitch.pc));

    if (pitch.isNatural) {
      dom.noteButtonsNaturals.appendChild(btn);
    } else {
      dom.noteButtonsAccidentals.appendChild(btn);
    }
  }

  // Fret answer buttons (0..12)
  dom.fretButtonsRow.innerHTML = '';
  for (let fret = 0; fret <= MAX_FRET; fret++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'answer-btn fret-answer-btn';
    btn.dataset.fret = String(fret);
    btn.textContent = fret === 0 ? 'Open (0)' : String(fret);
    btn.addEventListener('click', () => submitFretAnswer(fret));
    dom.fretButtonsRow.appendChild(btn);
  }
}

function populateDetentRail({ ticksEl, labelsEl, detents, titlePrefix, onSelectDetent }) {
  ticksEl.innerHTML = '';
  labelsEl.innerHTML = '';

  detents.forEach((detent, idx) => {
    const pos = (detent.t / 1000).toFixed(4);

    const tick = document.createElement('span');
    tick.className = 'detent-tick';
    tick.dataset.ms = String(detent.ms);
    tick.dataset.t = String(detent.t);
    tick.style.setProperty('--pos', pos);
    ticksEl.appendChild(tick);

    const labelBtn = document.createElement('button');
    labelBtn.type = 'button';
    labelBtn.className = 'detent-label-btn';
    if (idx === 0) labelBtn.classList.add('edge-start');
    if (idx === detents.length - 1) labelBtn.classList.add('edge-end');
    labelBtn.dataset.ms = String(detent.ms);
    labelBtn.style.setProperty('--pos', pos);
    labelBtn.title = `${titlePrefix} ${detent.label} (${formatDurationSeconds(detent.ms)})`;
    labelBtn.innerHTML = `<span class="detent-name">${detent.label}</span><span class="detent-sec">${detent.shortSec}</span>`;
    labelBtn.addEventListener('click', () => onSelectDetent(detent));
    labelsEl.appendChild(labelBtn);
  });
}

function buildSpeedSliderDetents() {
  populateDetentRail({
    ticksEl: dom.speedDetentTicks,
    labelsEl: dom.speedDetentLabels,
    detents: SPEED_DETENTS,
    titlePrefix: 'Set flash speed to',
    onSelectDetent: (detent) => {
      state.learn.flashDurationMs = detent.ms;
      saveState();
      updateSpeedSliderUI();
    },
  });

  populateDetentRail({
    ticksEl: dom.thinkDetentTicks,
    labelsEl: dom.thinkDetentLabels,
    detents: THINK_DETENTS,
    titlePrefix: "Enable Show '?' First at",
    onSelectDetent: (detent) => {
      state.learn.mysteryDurationMs = detent.ms;
      state.learn.thinkFirst = true;
      saveState();
      updateControlStates();
    },
  });
}

function syncDetentSliderUI({ sliderEl, ticksEl, labelsEl, detents, ms, maxMs, minMs }) {
  const matchedDetent = detents.find((d) => Math.abs(d.ms - ms) <= 15);
  const t = matchedDetent ? matchedDetent.t : msToLogSliderT(ms, maxMs, minMs);

  sliderEl.value = String(t);
  sliderEl.style.setProperty('--fill-pct', `${(t / 10).toFixed(2)}%`);

  for (const tick of ticksEl.querySelectorAll('.detent-tick')) {
    const tickMs = Number(tick.dataset.ms);
    const tickT = Number(tick.dataset.t);
    tick.classList.toggle('active', Boolean(matchedDetent && matchedDetent.ms === tickMs));
    tick.classList.toggle('passed', tickT <= t);
  }

  for (const btn of labelsEl.querySelectorAll('.detent-label-btn')) {
    const btnMs = Number(btn.dataset.ms);
    btn.classList.toggle('active', Boolean(matchedDetent && matchedDetent.ms === btnMs));
  }

  return matchedDetent;
}

function updateSpeedSliderUI() {
  const ms = state.learn.flashDurationMs;
  const matchedDetent = syncDetentSliderUI({
    sliderEl: dom.speedSlider,
    ticksEl: dom.speedDetentTicks,
    labelsEl: dom.speedDetentLabels,
    detents: SPEED_DETENTS,
    ms,
    maxMs: SPEED_MAX_MS,
    minMs: SPEED_MIN_MS,
  });

  if (matchedDetent) {
    dom.speedReadout.textContent = `${formatDurationSeconds(matchedDetent.ms)} · ${matchedDetent.label}`;
    dom.speedReadout.classList.remove('custom');
  } else {
    dom.speedReadout.textContent = formatDurationSeconds(ms);
    dom.speedReadout.classList.add('custom');
  }
}

function updateThinkSliderUI() {
  const ms = state.learn.mysteryDurationMs;
  const enabled = state.learn.thinkFirst;
  const matchedDetent = syncDetentSliderUI({
    sliderEl: dom.thinkSlider,
    ticksEl: dom.thinkDetentTicks,
    labelsEl: dom.thinkDetentLabels,
    detents: THINK_DETENTS,
    ms,
    maxMs: THINK_MAX_MS,
    minMs: THINK_MIN_MS,
  });

  dom.recallSliderBlock.classList.toggle('is-off', !enabled);
  dom.btnThinkFirst.setAttribute('aria-checked', String(enabled));

  const timeText = matchedDetent
    ? `${formatDurationSeconds(matchedDetent.ms)} · ${matchedDetent.label}`
    : formatDurationSeconds(ms);

  dom.thinkReadout.textContent = enabled ? timeText : `Off (${formatDurationSeconds(ms)})`;
  dom.thinkReadout.classList.toggle('off', !enabled);
}

/* ================= HELPERS & RENDERERS ================= */

function formatFretLabel(fret) {
  return fret === 0 ? 'Open (Fret 0)' : `Fret ${fret}`;
}

function formatStringSelection() {
  if (state.selectedStrings.size === 0) return 'No strings selected';
  if (state.selectedStrings.size === STRINGS.length) return 'All 6 Strings';
  return STRINGS_LOW_TO_HIGH.filter((str) => state.selectedStrings.has(str.number))
    .map((str) => str.label)
    .join(' / ');
}

function animateStringPluck(stringNumber) {
  const row = stringRowMap.get(stringNumber);
  if (!row) return;
  row.classList.remove('plucked');
  // Force reflow so rapid consecutive plucks re-trigger animation
  void row.offsetWidth;
  row.classList.add('plucked');
}

function playNoteFeedback(note) {
  if (!note) return;
  animateStringPluck(note.stringNumber);
  guitarAudio.pluck(note.freq);
}

function rebuildDecks() {
  const pool = buildNotePool({
    selectedStrings: state.selectedStrings,
    noteFilter: state.noteFilter,
    includeOpen: state.includeOpen,
  });
  state.learn.deck.setItems(pool);
  state.learn.round = 1;
  state.learn.indexInRound = 0;
  state.learn.totalInRound = pool.length;

  state.test.deck.setItems(pool);
}

function updateControlStates() {
  // Mode tabs
  const isLearn = state.mode === 'learn';
  dom.tabLearn.classList.toggle('active', isLearn);
  dom.tabLearn.setAttribute('aria-selected', String(isLearn));
  dom.tabTest.classList.toggle('active', !isLearn);
  dom.tabTest.setAttribute('aria-selected', String(!isLearn));

  dom.learnPanel.classList.toggle('hidden', !isLearn);
  dom.testPanel.classList.toggle('hidden', isLearn);

  // Peek toggle (disabled in Test Mode so answers stay hidden)
  dom.btnPeek.disabled = !isLearn;
  dom.btnPeek.classList.toggle('active', isLearn && state.peekNotes);
  dom.peekLabel.textContent = isLearn && state.peekNotes ? 'Peeking Notes' : 'Peek Notes';

  // Sound toggle
  dom.btnSound.classList.toggle('active', state.soundEnabled);
  dom.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
  dom.soundLabel.textContent = state.soundEnabled ? 'Sound On' : 'Muted';

  // String selector pills
  for (const btn of dom.stringSelector.querySelectorAll('.string-pill')) {
    const val = btn.dataset.string;
    const isSelectAll = val === 'all';
    const selected = isSelectAll
      ? state.selectedStrings.size === STRINGS.length
      : state.selectedStrings.has(Number(val));
    btn.classList.toggle('active', selected);
    if (!isSelectAll) btn.setAttribute('aria-pressed', String(selected));
  }

  // Note filter buttons
  for (const btn of dom.noteFilterGroup.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('active', btn.dataset.filter === state.noteFilter);
  }

  // Accidental display buttons
  for (const btn of dom.accidentalStyleGroup.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('active', btn.dataset.accidental === state.accidentalStyle);
  }

  // Include Open (0) chip
  dom.btnIncludeOpen.classList.toggle('active', state.includeOpen);
  dom.btnIncludeOpen.setAttribute('aria-pressed', String(state.includeOpen));

  // Speed & Think-First sliders
  updateSpeedSliderUI();
  updateThinkSliderUI();

  // Guitar tuner & metronome companion controls
  updateTunerUI();
  updateMetronomeUI();

  // Quiz type buttons
  for (const btn of dom.quizTypeGroup.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('active', btn.dataset.qtype === state.test.quizType);
  }

  // Update answer pad button labels & disabled states
  for (const btn of dom.answerPadNotes.querySelectorAll('.answer-btn')) {
    const pc = Number(btn.dataset.pc);
    const info = PITCH_CLASSES[pc];
    btn.textContent = formatPitchClass(pc, state.accidentalStyle);
    const disabledByFilter =
      (state.noteFilter === 'naturals' && !info.isNatural) ||
      (state.noteFilter === 'accidentals' && info.isNatural);
    btn.disabled = disabledByFilter || Boolean(state.test.currentQuestion?.answered);
  }

  for (const btn of dom.fretButtonsRow.querySelectorAll('.fret-answer-btn')) {
    const fret = Number(btn.dataset.fret);
    const disabledByOpen = fret === 0 && !state.includeOpen;
    btn.disabled = disabledByOpen || Boolean(state.test.currentQuestion?.answered);
  }

  // Stage header badge & hint
  const focusLabel = formatStringSelection();
  dom.activeStringBadge.textContent = state.selectedStrings.size
    ? `Focusing: ${focusLabel}`
    : focusLabel;

  if (state.selectedStrings.size === 0) {
    dom.fretboardHint.textContent = 'Select one or more strings to practice';
  } else if (isLearn) {
    dom.fretboardHint.textContent = state.learn.isRunning
      ? 'Watch the fretboard as each note flashes momentarily in random order'
      : 'Press Start Flash for random momentary drills, or click any fret to hear and inspect it';
  } else {
    const q = state.test.currentQuestion;
    if (q && q.direction === 'note-to-fret' && !q.answered) {
      dom.fretboardHint.textContent = `Click the matching fret on the ${q.note.stringLabel} string (or choose a fret button below)`;
    } else {
      dom.fretboardHint.textContent = 'Identify the prompted note or fret to build instant fretboard recall';
    }
  }
}

/**
 * Renders string focus highlights, clickable fret cells, and note pucks
 * across all 78 positions on the 6-string neck.
 */
function renderFretboardState() {
  const isLearn = state.mode === 'learn';
  const q = state.test.currentQuestion;
  const canExplore = isLearn && !state.learn.isRunning && state.selectedStrings.size > 0;

  for (const str of STRINGS) {
    const row = stringRowMap.get(str.number);
    const badge = stringBadgeMap.get(str.number);
    const isFocused =
      !isLearn && q ? q.note.stringNumber === str.number : state.selectedStrings.has(str.number);

    row.classList.toggle('focused', isFocused);
    row.classList.toggle('dimmed', !isFocused);
    badge.setAttribute('aria-pressed', String(state.selectedStrings.has(str.number)));
  }

  // Clear all pucks & clickable reticles first
  const minFret = state.includeOpen ? 0 : 1;
  for (const [key, { cell, puck }] of cellMap.entries()) {
    const [sStr, fStr] = key.split(':');
    const sNum = Number(sStr);
    const fret = Number(fStr);

    puck.className = 'note-puck';
    puck.textContent = '';

    // Determine clickability
    let clickable = false;
    if (canExplore) {
      clickable = true;
    } else if (!isLearn && q && !q.answered && q.direction === 'note-to-fret') {
      clickable = sNum === q.note.stringNumber && fret >= minFret;
    }
    cell.classList.toggle('clickable', clickable);
  }

  // 1. Optional Peek Reference Layer (Learn Mode only)
  if (isLearn && state.peekNotes) {
    const pool = buildNotePool({
      selectedStrings: state.selectedStrings,
      noteFilter: state.noteFilter,
      includeOpen: state.includeOpen,
    });
    for (const note of pool) {
      const entry = cellMap.get(`${note.stringNumber}:${note.fret}`);
      if (!entry) continue;
      entry.puck.className = 'note-puck peek visible';
      entry.puck.textContent = formatNote(note, state.accidentalStyle);
    }
  }

  // 2. Learn Mode Active Momentary Puck
  if (isLearn && state.learn.activeNote) {
    const n = state.learn.activeNote;
    const entry = cellMap.get(`${n.stringNumber}:${n.fret}`);
    if (entry) {
      if (state.learn.phase === 'mystery') {
        entry.puck.className = 'note-puck mystery visible';
        entry.puck.textContent = '?';
      } else if (state.learn.phase === 'revealed' || state.learn.phase === 'explore') {
        entry.puck.className = 'note-puck flash visible';
        entry.puck.textContent = formatNote(n, state.accidentalStyle);
      }
    }
  }

  // 3. Test Mode Active Quiz Pucks
  if (!isLearn && q) {
    if (q.direction === 'fret-to-note') {
      const targetEntry = cellMap.get(`${q.note.stringNumber}:${q.note.fret}`);
      if (targetEntry) {
        if (!q.answered) {
          targetEntry.puck.className = 'note-puck quiz-target visible';
          targetEntry.puck.textContent = '?';
        } else {
          targetEntry.puck.className = 'note-puck correct visible';
          targetEntry.puck.textContent = formatNote(q.note, state.accidentalStyle);
        }
      }
      // If wrong note was guessed, also show where that guessed note actually lives on the same string
      if (q.answered && !q.wasCorrect && typeof q.userGuess === 'number') {
        const wrongFrets = getMatchingFretsOnString(
          q.note.stringNumber,
          q.userGuess,
          state.includeOpen
        );
        for (const wf of wrongFrets) {
          if (wf === q.note.fret) continue;
          const wrongEntry = cellMap.get(`${q.note.stringNumber}:${wf}`);
          if (wrongEntry) {
            wrongEntry.puck.className = 'note-puck wrong visible';
            wrongEntry.puck.textContent = formatPitchClass(q.userGuess, state.accidentalStyle);
          }
        }
      }
    } else if (q.direction === 'note-to-fret') {
      if (q.answered) {
        // Highlight valid fret(s) in emerald
        for (const vf of q.validFrets) {
          const entry = cellMap.get(`${q.note.stringNumber}:${vf}`);
          if (entry) {
            entry.puck.className = 'note-puck correct visible';
            entry.puck.textContent = formatNote(q.note, state.accidentalStyle);
          }
        }
        // If user picked a wrong fret, highlight their picked fret in coral with its actual note name
        if (!q.wasCorrect && typeof q.userGuess === 'number') {
          const wrongNote = getNoteAt(q.note.stringNumber, q.userGuess);
          const wrongEntry = cellMap.get(`${q.note.stringNumber}:${q.userGuess}`);
          if (wrongEntry && wrongNote) {
            wrongEntry.puck.className = 'note-puck wrong visible';
            wrongEntry.puck.textContent = formatNote(wrongNote, state.accidentalStyle);
          }
        }
      }
    }
  }
}

/* ================= GUITAR TUNER ENGINE ================= */

function centsToMeterPct(clampedCents) {
  return 50 + (clampedCents / 50) * 46;
}

function formatSignedCents(cents) {
  const rounded = Math.round(cents);
  if (rounded === 0) return '0¢';
  return rounded > 0 ? `+${rounded}¢` : `−${Math.abs(rounded)}¢`;
}

function buildTunerMeterTicks() {
  dom.tunerMeterTicks.innerHTML = '';
  for (let c = -50; c <= 50; c += 5) {
    const tick = document.createElement('span');
    tick.className = 'tuner-tick';
    if (c === 0) {
      tick.classList.add('zero');
    } else if (c % 25 === 0) {
      tick.classList.add('major');
    }
    tick.style.setProperty('--tick-pct', `${centsToMeterPct(c).toFixed(2)}%`);
    dom.tunerMeterTicks.appendChild(tick);
  }
}

function buildTunerStringButtons() {
  dom.tunerStringsRow.innerHTML = '';
  for (const target of OPEN_STRING_TARGETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tuner-str-btn';
    btn.dataset.string = String(target.stringNumber);
    btn.title = `${target.label} (${target.freq.toFixed(1)} Hz) — click to hear reference tone`;
    btn.innerHTML = `
      <span class="tuned-dot" aria-hidden="true"></span>
      <span class="tuner-str-num">${ORDINALS[target.stringNumber]}</span>
      <span class="tuner-str-note">${target.displayName}</span>
    `;
    btn.addEventListener('click', () => handleTunerStringClick(target));
    dom.tunerStringsRow.appendChild(btn);
  }
}

function showTemporaryTunerMessage(msg, durationMs = 2600) {
  const t = state.tuner;
  if (t.statusOverrideTimerId) {
    clearTimeout(t.statusOverrideTimerId);
  }
  t.statusOverrideMsg = msg;
  updateTunerUI();
  t.statusOverrideTimerId = setTimeout(() => {
    t.statusOverrideMsg = null;
    t.statusOverrideTimerId = null;
    updateTunerUI();
  }, durationMs);
}

function handleTunerStringClick(target) {
  const t = state.tuner;

  if (t.tuningMode === 'guitar') {
    if (t.lockedString !== target.stringNumber) {
      t.lockedString = target.stringNumber;
      // Re-evaluate active reading against newly locked string immediately
      if (t.reading) {
        t.reading = analyzeTunerPitch(t.reading.freq, {
          tuningMode: 'guitar',
          lockedString: t.lockedString,
        });
      }
    }
  }

  animateStringPluck(target.stringNumber);

  if (state.soundEnabled) {
    guitarAudio.pluck(target.freq, 2.3);
    if (!t.isListening) {
      if (t.referenceTimerId) clearTimeout(t.referenceTimerId);
      t.referencePreview = target;
      t.referenceTimerId = setTimeout(() => {
        t.referencePreview = null;
        t.referenceTimerId = null;
        updateTunerUI();
      }, 2300);
    }
  } else {
    showTemporaryTunerMessage(
      'Sound is muted — turn Sound On in the top bar to hear reference tones.'
    );
  }

  updateTunerUI();
}

function setTunerAutoString() {
  const t = state.tuner;
  if (t.tuningMode !== 'guitar' || t.lockedString === null) return;
  t.lockedString = null;
  if (t.reading) {
    t.reading = analyzeTunerPitch(t.reading.freq, {
      tuningMode: 'guitar',
      lockedString: null,
    });
  }
  updateTunerUI();
}

function setTunerMode(nextMode) {
  if (!['guitar', 'chromatic'].includes(nextMode) || state.tuner.tuningMode === nextMode) return;
  const t = state.tuner;
  t.tuningMode = nextMode;
  if (t.reading) {
    t.reading = analyzeTunerPitch(t.reading.freq, {
      tuningMode: t.tuningMode,
      lockedString: t.lockedString,
    });
  }
  saveState();
  updateTunerUI();
}

function describeMicError(err) {
  const name = err?.name || err?.code || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission blocked — allow mic access in your browser, or tune by ear with the string buttons.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone found — connect a mic to tune live, or tap any string to tune by ear.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Microphone is busy in another app — close other audio apps and try again.';
  }
  if (name === 'MIC_UNSUPPORTED') {
    return 'Live microphone tuning requires HTTPS or localhost in a modern browser.';
  }
  return 'Could not access microphone — tap any string on the right to hear its reference pitch.';
}

function updateTunerUI() {
  const t = state.tuner;
  const isGuitarMode = t.tuningMode === 'guitar';
  const r = t.reading;

  // Topbar button & LED
  dom.btnTuner.classList.toggle('active', t.panelOpen);
  dom.btnTuner.classList.toggle('is-running', t.isListening);
  dom.btnTuner.classList.toggle('is-in-tune', Boolean(t.isListening && r && r.isInTune));
  dom.btnTuner.setAttribute('aria-expanded', String(t.panelOpen));

  dom.tunerTopLed.className = 'tuner-top-led';
  if (t.isListening) {
    if (!r) {
      dom.tunerTopLed.classList.add('state-listening');
      dom.tunerTopLabel.textContent = t.panelOpen ? 'Tuner' : 'Listening…';
    } else {
      const noteText = formatPitchClass(r.pc, state.accidentalStyle);
      const toneClass = r.isInTune ? 'state-in-tune' : r.isClose ? 'state-close' : 'state-off';
      dom.tunerTopLed.classList.add(toneClass);
      dom.tunerTopLabel.textContent = t.panelOpen
        ? 'Tuner'
        : `${noteText}${r.octave} · ${formatSignedCents(r.cents)}`;
    }
  } else {
    dom.tunerTopLabel.textContent = 'Tuner';
  }

  dom.tunerPanel.classList.toggle('hidden', !t.panelOpen);
  dom.tunerPanel.classList.toggle('is-in-tune', Boolean(t.isListening && r && r.isInTune));

  // Transport button & input meter
  dom.btnTunerToggle.disabled = t.isStarting;
  dom.btnTunerToggle.classList.toggle('running', t.isListening);
  dom.btnTunerToggle.setAttribute('aria-pressed', String(t.isListening));
  dom.tunerToggleIcon.textContent = t.isListening ? '■' : '▶';
  dom.tunerToggleText.textContent = t.isStarting
    ? 'Starting…'
    : t.isListening
      ? 'Stop Mic'
      : 'Start Mic';

  const levelPct = t.isListening ? Math.min(100, Math.pow(t.inputLevel * 6.5, 0.65) * 100) : 0;
  dom.tunerLevelFill.style.width = `${levelPct.toFixed(1)}%`;

  // Mode segmented toggle & Auto String chip
  for (const btn of dom.tunerModeGroup.querySelectorAll('.seg-btn')) {
    const active = btn.dataset.tmode === t.tuningMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  const isAutoActive = isGuitarMode && t.lockedString === null;
  dom.btnTunerAuto.disabled = !isGuitarMode;
  dom.btnTunerAuto.classList.toggle('active', isAutoActive);
  dom.btnTunerAuto.setAttribute('aria-pressed', String(isAutoActive));
  dom.tunerStringsLabel.textContent = isGuitarMode
    ? 'Target String & Reference'
    : 'Reference Tones (Open Strings)';
  dom.tunerToneHint.textContent = isGuitarMode ? '♪ Tap to lock & hear' : '♪ Tap string to hear';

  // 6-String buttons
  for (const btn of dom.tunerStringsRow.querySelectorAll('.tuner-str-btn')) {
    const sNum = Number(btn.dataset.string);
    const target = OPEN_STRING_TARGETS.find((s) => s.stringNumber === sNum);
    const isLocked = isGuitarMode && t.lockedString === sNum;
    const isDetected = Boolean(r && r.stringNumber === sNum && !isLocked);
    const isStringInTune = Boolean(r && r.stringNumber === sNum && r.isInTune);
    const isTuned = t.tunedStrings.has(sNum);

    if (target) {
      btn.title = isGuitarMode
        ? `${target.label} (${target.freq.toFixed(1)} Hz) — click to lock target string & hear reference tone`
        : `${target.label} (${target.freq.toFixed(1)} Hz) — click to hear reference tone`;
    }

    btn.classList.toggle('is-locked', isLocked);
    btn.classList.toggle('is-detected', isDetected && !isStringInTune);
    btn.classList.toggle('is-in-tune', isStringInTune);
    btn.classList.toggle('is-tuned', isTuned);
    btn.setAttribute('aria-pressed', String(isLocked));
  }

  // Gauge card, readout, needle, and coaching status
  dom.tunerGaugeCard.classList.toggle('is-holding', Boolean(r && t.isHoldingReading));
  dom.tunerGaugeCard.classList.toggle('is-in-tune', Boolean(r && r.isInTune));
  dom.tunerFlatCue.className = 'tuner-side-cue flat-cue';
  dom.tunerSharpCue.className = 'tuner-side-cue sharp-cue';

  if (r) {
    const noteLabel = formatPitchClass(r.pc, state.accidentalStyle);
    const stateClass = r.isInTune ? 'state-in-tune' : r.isClose ? 'state-close' : 'state-off';

    dom.tunerNoteName.textContent = noteLabel;
    dom.tunerNoteOctave.textContent = String(r.octave);
    dom.tunerNoteBadge.className = `tuner-note-badge ${stateClass}${
      noteLabel.length > 2 ? ' wide-label' : ''
    }`;

    if (r.status === 'flat') {
      dom.tunerFlatCue.classList.add(r.isClose ? 'active-warn' : 'active-far');
    } else if (r.status === 'sharp') {
      dom.tunerSharpCue.classList.add(r.isClose ? 'active-warn' : 'active-far');
    }

    const centsText = r.isInTune
      ? `${formatSignedCents(r.cents)} · In Tune`
      : r.isOutOfScale
        ? `${formatSignedCents(r.cents)} (${r.cents < 0 ? 'Far Low' : 'Far High'})`
        : formatSignedCents(r.cents);
    dom.tunerCentsPill.textContent = centsText;
    dom.tunerCentsPill.className = `tuner-cents-pill ${stateClass}`;
    dom.tunerFreqText.textContent = `${r.freq.toFixed(1)} Hz · Target ${r.targetFreq.toFixed(1)} Hz`;

    const needlePct = centsToMeterPct(r.clampedCents);
    dom.tunerMeterNeedle.style.setProperty('--needle-pos', `${needlePct.toFixed(2)}%`);
    dom.tunerMeterNeedle.className = `tuner-meter-needle active ${stateClass}`;

    const fillLeft = Math.min(50, needlePct);
    const fillWidth = Math.abs(needlePct - 50);
    dom.tunerMeterFill.style.left = `${fillLeft.toFixed(2)}%`;
    dom.tunerMeterFill.style.width = `${fillWidth.toFixed(2)}%`;
    dom.tunerMeterFill.className = `tuner-meter-fill visible ${stateClass}`;

    // Status message
    dom.tunerStatusText.className = 'tuner-status-text';
    if (t.statusOverrideMsg) {
      dom.tunerStatusText.textContent = t.statusOverrideMsg;
    } else if (r.isInTune) {
      dom.tunerStatusText.classList.add('is-in-tune');
      dom.tunerStatusText.textContent = r.stringLabel
        ? `In tune ✓ — ${r.stringLabel} (${noteLabel}${r.octave})`
        : `In tune ✓ — ${noteLabel}${r.octave} (${r.freq.toFixed(1)} Hz)`;
    } else {
      dom.tunerStatusText.classList.add('is-coaching');
      const heardLabel = formatPitchClass(r.heardPc, state.accidentalStyle);
      if (isGuitarMode && Math.abs(r.cents) > 55) {
        const dir = r.cents < 0 ? 'Tune UP ↑' : 'Tune DOWN ↓';
        dom.tunerStatusText.textContent = `Hearing ${heardLabel}${r.heardOctave} — ${dir} toward ${r.stringLabel}`;
      } else if (r.status === 'flat') {
        dom.tunerStatusText.textContent = r.stringLabel
          ? `Flat — Tune UP ↑ on ${r.stringLabel}`
          : `Flat — Tune UP ↑ toward ${noteLabel}${r.octave}`;
      } else {
        dom.tunerStatusText.textContent = r.stringLabel
          ? `Sharp — Tune DOWN ↓ on ${r.stringLabel}`
          : `Sharp — Tune DOWN ↓ toward ${noteLabel}${r.octave}`;
      }
    }
    return;
  }

  // No live microphone reading — check reference tone preview or idle/error state
  dom.tunerMeterNeedle.style.setProperty('--needle-pos', '50%');
  dom.tunerMeterNeedle.className = 'tuner-meter-needle';
  dom.tunerMeterFill.style.left = '50%';
  dom.tunerMeterFill.style.width = '0%';
  dom.tunerMeterFill.className = 'tuner-meter-fill';

  if (!t.isListening && t.referencePreview) {
    const ref = t.referencePreview;
    const refLabel = formatPitchClass(ref.pc, state.accidentalStyle);
    dom.tunerNoteName.textContent = refLabel;
    dom.tunerNoteOctave.textContent = String(ref.octave);
    dom.tunerNoteBadge.className = `tuner-note-badge state-close${
      refLabel.length > 2 ? ' wide-label' : ''
    }`;
    dom.tunerCentsPill.textContent = '♪ Reference Tone';
    dom.tunerCentsPill.className = 'tuner-cents-pill state-close';
    dom.tunerFreqText.textContent = `${ref.label} · ${ref.freq.toFixed(1)} Hz`;
  } else {
    const lockedTarget =
      isGuitarMode && t.lockedString !== null
        ? OPEN_STRING_TARGETS.find((s) => s.stringNumber === t.lockedString)
        : null;

    if (lockedTarget) {
      dom.tunerNoteName.textContent = formatPitchClass(lockedTarget.pc, state.accidentalStyle);
      dom.tunerNoteOctave.textContent = String(lockedTarget.octave);
      dom.tunerNoteBadge.className = 'tuner-note-badge idle';
      dom.tunerCentsPill.textContent = `Locked · ${ORDINALS[lockedTarget.stringNumber]} String`;
      dom.tunerCentsPill.className = 'tuner-cents-pill idle';
      dom.tunerFreqText.textContent = `Target ${lockedTarget.freq.toFixed(1)} Hz`;
    } else {
      dom.tunerNoteName.textContent = '—';
      dom.tunerNoteOctave.textContent = '';
      dom.tunerNoteBadge.className = 'tuner-note-badge idle';
      dom.tunerCentsPill.textContent = `A4 = ${TUNER_A4_HZ} Hz`;
      dom.tunerCentsPill.className = 'tuner-cents-pill idle';
      dom.tunerFreqText.textContent = isGuitarMode
        ? 'Standard (E A D G B e)'
        : 'Chromatic (All 12 Notes)';
    }
  }

  dom.tunerStatusText.className = 'tuner-status-text';
  if (t.statusOverrideMsg) {
    dom.tunerStatusText.textContent = t.statusOverrideMsg;
  } else if (t.errorMsg) {
    dom.tunerStatusText.classList.add('is-error');
    dom.tunerStatusText.textContent = t.errorMsg;
  } else if (t.isStarting) {
    dom.tunerStatusText.textContent = 'Requesting microphone access…';
  } else if (t.isListening) {
    dom.tunerStatusText.textContent =
      isGuitarMode && t.lockedString !== null
        ? `Listening for ${ORDINALS[t.lockedString]} string — pluck a single note…`
        : 'Listening — pluck a single guitar string clearly…';
  } else if (t.referencePreview) {
    dom.tunerStatusText.textContent = `Playing ${t.referencePreview.label} (${t.referencePreview.freq.toFixed(1)} Hz) reference tone.`;
  } else {
    dom.tunerStatusText.textContent =
      'Enable mic to tune live, or tap a string to hear its reference pitch.';
  }
}

function tunerAnalysisLoop(nowMs) {
  const t = state.tuner;
  if (!t.isListening) return;

  if (nowMs - t.lastAnalyzeAtMs >= TUNER_ANALYZE_INTERVAL_MS) {
    t.lastAnalyzeAtMs = nowMs;
    const frame = guitarAudio.readTunerSamples();

    if (frame) {
      const det = detectPitchYin(frame.samples, frame.sampleRate, {
        workBuffers: t.workBuffers,
      });

      // Smooth input meter decay / attack
      t.inputLevel =
        det.rms > t.inputLevel
          ? det.rms
          : t.inputLevel * 0.82 + det.rms * 0.18;

      if (det.freq !== null) {
        const smoothedFreq = t.smoother.push(det.freq, nowMs);
        const reading = analyzeTunerPitch(smoothedFreq, {
          tuningMode: t.tuningMode,
          lockedString: t.lockedString,
          prevTargetMidi: t.reading?.targetMidi ?? null,
          prevStringNumber: t.reading?.stringNumber ?? null,
        });

        t.reading = reading;
        t.lastReadingAtMs = nowMs;
        t.isHoldingReading = false;

        // Track sustained in-tune lock on standard strings to light up tuned dots
        if (reading && reading.isInTune && reading.stringNumber !== null) {
          if (t.inTuneCandidateString === reading.stringNumber) {
            if (nowMs - t.inTuneSinceMs >= TUNER_TUNED_LATCH_MS) {
              t.tunedStrings.add(reading.stringNumber);
            }
          } else {
            t.inTuneCandidateString = reading.stringNumber;
            t.inTuneSinceMs = nowMs;
          }
        } else {
          t.inTuneCandidateString = null;
          t.inTuneSinceMs = 0;
        }
      } else {
        t.inTuneCandidateString = null;
        t.inTuneSinceMs = 0;

        if (t.reading) {
          if (nowMs - t.lastReadingAtMs <= TUNER_HOLD_READING_MS) {
            t.isHoldingReading = true;
          } else {
            t.reading = null;
            t.isHoldingReading = false;
            t.smoother.reset();
          }
        }
      }

      updateTunerUI();
    }
  }

  t.rafId = requestAnimationFrame(tunerAnalysisLoop);
}

async function startTuner() {
  const t = state.tuner;
  if (t.isListening || t.isStarting) return;

  t.isStarting = true;
  t.errorMsg = null;
  t.referencePreview = null;
  if (t.referenceTimerId) {
    clearTimeout(t.referenceTimerId);
    t.referenceTimerId = null;
  }
  updateTunerUI();

  try {
    const res = await guitarAudio.startTunerMic({
      onEnded: () => {
        stopTuner();
      },
    });
    t.isStarting = false;
    if (res?.cancelled) {
      updateTunerUI();
      return;
    }
    t.isListening = true;
    t.reading = null;
    t.isHoldingReading = false;
    t.inputLevel = 0;
    t.lastAnalyzeAtMs = 0;
    t.smoother.reset();
    updateTunerUI();
    t.rafId = requestAnimationFrame(tunerAnalysisLoop);
  } catch (err) {
    t.isStarting = false;
    t.isListening = false;
    t.errorMsg = describeMicError(err);
    updateTunerUI();
  }
}

function stopTuner() {
  const t = state.tuner;
  if (t.rafId) {
    cancelAnimationFrame(t.rafId);
    t.rafId = null;
  }
  guitarAudio.stopTunerMic();
  t.isStarting = false;
  t.isListening = false;
  t.reading = null;
  t.isHoldingReading = false;
  t.inputLevel = 0;
  t.inTuneCandidateString = null;
  t.inTuneSinceMs = 0;
  t.smoother.reset();
  updateTunerUI();
}

function toggleTunerListening() {
  if (state.tuner.isListening || state.tuner.isStarting) {
    stopTuner();
  } else {
    startTuner();
  }
}

function toggleTunerPanel() {
  state.tuner.panelOpen = !state.tuner.panelOpen;
  saveState();
  updateTunerUI();
}

/* ================= METRONOME ENGINE ================= */

function buildMetronomeBeatDots() {
  const { beats } = TIME_SIGNATURES[state.metronome.timeSignature] || TIME_SIGNATURES['4/4'];
  dom.metroBeatDots.innerHTML = '';

  for (let i = 0; i < beats; i++) {
    const dot = document.createElement('span');
    dot.className = 'metro-beat-dot';
    if (i === 0) {
      dot.classList.add('is-downbeat');
    } else if (state.metronome.timeSignature === '6/8' && i === 3) {
      dot.classList.add('is-secondary-accent');
    }
    dot.dataset.beat = String(i);
    dot.textContent = String(i + 1);
    dom.metroBeatDots.appendChild(dot);
  }
}

function clearMetronomeVisualBeats() {
  state.metronome.activeBeatIndex = -1;
  for (const dot of dom.metroBeatDots.querySelectorAll('.metro-beat-dot')) {
    dot.classList.remove('active', 'accent-strong', 'accent-medium', 'accent-normal');
  }
  if (state.metronome.ledClearTimerId) {
    clearTimeout(state.metronome.ledClearTimerId);
    state.metronome.ledClearTimerId = null;
  }
  dom.metroTopLed.classList.remove('pulse-strong', 'pulse-medium', 'pulse-normal');
}

function activateMetronomeVisualBeat(beatIndex, accentLevel) {
  state.metronome.activeBeatIndex = beatIndex;
  const dots = dom.metroBeatDots.querySelectorAll('.metro-beat-dot');
  dots.forEach((dot, idx) => {
    dot.classList.remove('active', 'accent-strong', 'accent-medium', 'accent-normal');
    if (idx === beatIndex) {
      void dot.offsetWidth;
      dot.classList.add('active', `accent-${accentLevel}`);
    }
  });

  if (state.metronome.ledClearTimerId) {
    clearTimeout(state.metronome.ledClearTimerId);
  }
  dom.metroTopLed.classList.remove('pulse-strong', 'pulse-medium', 'pulse-normal');
  void dom.metroTopLed.offsetWidth;
  dom.metroTopLed.classList.add(`pulse-${accentLevel}`);

  const pulseMs = Math.max(70, Math.min(170, Math.round((60000 / state.metronome.bpm) * 0.45)));
  state.metronome.ledClearTimerId = setTimeout(() => {
    dom.metroTopLed.classList.remove('pulse-strong', 'pulse-medium', 'pulse-normal');
    state.metronome.ledClearTimerId = null;
  }, pulseMs);
}

function updateMetronomeUI() {
  const { panelOpen, isRunning, bpm, timeSignature } = state.metronome;

  dom.btnMetronome.classList.toggle('active', panelOpen);
  dom.btnMetronome.classList.toggle('is-running', isRunning);
  dom.btnMetronome.setAttribute('aria-expanded', String(panelOpen));
  dom.metroTopLabel.textContent = isRunning ? `${bpm} BPM` : 'Metronome';

  dom.metronomePanel.classList.toggle('hidden', !panelOpen);

  dom.btnMetroToggle.classList.toggle('running', isRunning);
  dom.btnMetroToggle.setAttribute('aria-pressed', String(isRunning));
  dom.metroToggleIcon.textContent = isRunning ? '■' : '▶';
  dom.metroToggleText.textContent = isRunning ? 'Stop' : 'Start';

  const pct = ((bpm - METRO_MIN_BPM) / (METRO_MAX_BPM - METRO_MIN_BPM)) * 100;
  dom.metroBpmSlider.value = String(bpm);
  dom.metroBpmSlider.style.setProperty('--fill-pct', `${pct.toFixed(2)}%`);
  dom.metroBpmReadout.textContent = `${bpm} BPM · ${getTempoMarking(bpm)}`;

  dom.btnBpmDown.disabled = bpm <= METRO_MIN_BPM;
  dom.btnBpmUp.disabled = bpm >= METRO_MAX_BPM;

  for (const btn of dom.metroTimeSigGroup.querySelectorAll('.seg-btn')) {
    const active = btn.dataset.timesig === timeSignature;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function getMetronomeClock() {
  const ctx = guitarAudio.ensureClockContext();
  if (ctx && ctx.state === 'running') {
    return { source: 'audio', now: ctx.currentTime };
  }
  return { source: 'perf', now: performance.now() / 1000 };
}

function metronomeSchedulerTick() {
  const m = state.metronome;
  if (!m.isRunning) return;

  const { source, now } = getMetronomeClock();

  // Smoothly rebase timestamps if AudioContext finishes resuming after initial click
  if (m.clockSource && m.clockSource !== source) {
    const prevNow =
      m.clockSource === 'perf' ? performance.now() / 1000 : (guitarAudio.ctx?.currentTime ?? now);
    const remaining = Math.max(0.01, m.nextBeatTime - prevNow);
    const offset = now - prevNow;
    m.nextBeatTime = now + remaining;
    if (m.lastScheduledBeatTime !== null) {
      m.lastScheduledBeatTime += offset;
    }
    for (const item of m.visualQueue) {
      item.time += offset;
    }
  }
  m.clockSource = source;

  // Guard against firing a burst of backlog clicks when returning from a backgrounded tab
  if (m.nextBeatTime < now - 0.2) {
    m.nextBeatTime = now + 0.02;
    m.visualQueue.length = 0;
  }

  const { beats } = TIME_SIGNATURES[m.timeSignature] || TIME_SIGNATURES['4/4'];

  while (m.nextBeatTime < now + METRO_SCHEDULE_AHEAD_SEC) {
    const beatIndex = m.nextBeatIndex % beats;
    const accentLevel = getBeatAccentLevel(beatIndex, m.timeSignature);

    if (source === 'audio') {
      guitarAudio.scheduleMetronomeClick(m.nextBeatTime, accentLevel);
    } else if (guitarAudio.ctx) {
      const audioWhen = guitarAudio.ctx.currentTime + Math.max(0, m.nextBeatTime - now);
      guitarAudio.scheduleMetronomeClick(audioWhen, accentLevel);
    }

    m.visualQueue.push({
      beatIndex,
      accentLevel,
      time: m.nextBeatTime,
    });

    m.lastScheduledBeatTime = m.nextBeatTime;
    m.nextBeatTime += 60 / m.bpm;
    m.nextBeatIndex = (beatIndex + 1) % beats;
  }
}

function metronomeVisualLoop() {
  const m = state.metronome;
  if (!m.isRunning) return;

  const { now } = getMetronomeClock();
  let triggered = null;
  while (m.visualQueue.length > 0 && m.visualQueue[0].time <= now + 0.012) {
    triggered = m.visualQueue.shift();
  }
  if (triggered) {
    activateMetronomeVisualBeat(triggered.beatIndex, triggered.accentLevel);
  }

  m.rafId = requestAnimationFrame(metronomeVisualLoop);
}

function startMetronome() {
  const m = state.metronome;
  if (m.isRunning) return;

  const { source, now } = getMetronomeClock();
  m.isRunning = true;
  m.clockSource = source;
  m.nextBeatIndex = 0;
  m.nextBeatTime = now + 0.025;
  m.lastScheduledBeatTime = null;
  m.visualQueue = [];

  updateMetronomeUI();
  metronomeSchedulerTick();
  m.schedulerTimerId = setInterval(metronomeSchedulerTick, METRO_LOOKAHEAD_MS);
  m.rafId = requestAnimationFrame(metronomeVisualLoop);
}

function stopMetronome() {
  const m = state.metronome;
  if (m.schedulerTimerId) {
    clearInterval(m.schedulerTimerId);
    m.schedulerTimerId = null;
  }
  if (m.rafId) {
    cancelAnimationFrame(m.rafId);
    m.rafId = null;
  }
  m.isRunning = false;
  m.clockSource = null;
  m.lastScheduledBeatTime = null;
  m.visualQueue = [];
  clearMetronomeVisualBeats();
  updateMetronomeUI();
}

function toggleMetronomeRunning() {
  if (state.metronome.isRunning) {
    stopMetronome();
  } else {
    startMetronome();
  }
}

function toggleMetronomePanel() {
  state.metronome.panelOpen = !state.metronome.panelOpen;
  saveState();
  updateMetronomeUI();
}

function setMetronomeBpm(nextBpm, persist = true) {
  const m = state.metronome;
  const clamped = clampBpm(nextBpm);
  if (clamped === m.bpm) {
    if (persist) saveState();
    return;
  }
  m.bpm = clamped;

  // If the next beat has not yet entered the Web Audio lookahead window, retarget it immediately
  if (m.isRunning && m.lastScheduledBeatTime !== null) {
    const { now } = getMetronomeClock();
    if (m.nextBeatTime > now + METRO_SCHEDULE_AHEAD_SEC) {
      m.nextBeatTime = Math.max(now + 0.025, m.lastScheduledBeatTime + 60 / clamped);
      metronomeSchedulerTick();
    }
  }

  updateMetronomeUI();
  if (persist) saveState();
}

function setMetronomeTimeSignature(timeSig) {
  if (!(timeSig in TIME_SIGNATURES) || state.metronome.timeSignature === timeSig) return;
  state.metronome.timeSignature = timeSig;
  state.metronome.nextBeatIndex = 0;
  buildMetronomeBeatDots();
  if (!state.metronome.isRunning) {
    clearMetronomeVisualBeats();
  }
  saveState();
  updateMetronomeUI();
}

function handleTapTempo() {
  const m = state.metronome;
  const nowMs = performance.now();

  if (
    m.tapTimestamps.length > 0 &&
    nowMs - m.tapTimestamps[m.tapTimestamps.length - 1] > METRO_TAP_RESET_MS
  ) {
    m.tapTimestamps = [];
  }

  m.tapTimestamps.push(nowMs);
  if (m.tapTimestamps.length > METRO_MAX_TAP_SAMPLES) {
    m.tapTimestamps.shift();
  }

  if (m.tapFlashTimerId) clearTimeout(m.tapFlashTimerId);
  dom.btnTapTempo.classList.add('tapping');
  m.tapFlashTimerId = setTimeout(() => {
    dom.btnTapTempo.classList.remove('tapping');
    m.tapFlashTimerId = null;
  }, 200);

  if (m.tapTimestamps.length >= 2) {
    const spanMs = m.tapTimestamps[m.tapTimestamps.length - 1] - m.tapTimestamps[0];
    const avgIntervalMs = spanMs / (m.tapTimestamps.length - 1);
    dom.btnTapTempo.textContent = 'Tap';
    setMetronomeBpm(60000 / avgIntervalMs, true);
  } else {
    dom.btnTapTempo.textContent = 'Tap…';
  }

  if (m.tapResetTimerId) clearTimeout(m.tapResetTimerId);
  m.tapResetTimerId = setTimeout(() => {
    m.tapTimestamps = [];
    dom.btnTapTempo.textContent = 'Tap';
    m.tapResetTimerId = null;
  }, METRO_TAP_RESET_MS);
}

/* ================= LEARN MODE ENGINE ================= */

function clearLearnTimer() {
  if (state.learn.timerId) {
    clearTimeout(state.learn.timerId);
    state.learn.timerId = null;
  }
}

function animateLearnProgressBar(durationMs, mode = 'shrink') {
  const bar = dom.learnTimerBar;
  bar.style.transition = 'none';
  bar.style.width = mode === 'shrink' ? '100%' : '0%';
  void bar.offsetWidth;
  if (durationMs > 0) {
    bar.style.transition = `width ${durationMs}ms linear`;
    bar.style.width = mode === 'shrink' ? '0%' : '100%';
  }
}

function resetLearnProgressBar() {
  const bar = dom.learnTimerBar;
  bar.style.transition = 'none';
  bar.style.width = '0%';
}

function updateLearnReadout() {
  const { isRunning, activeNote, phase, round, indexInRound, totalInRound } = state.learn;
  const hasSelectedStrings = state.selectedStrings.size > 0;
  dom.learnCycleBadge.textContent = `Round ${round} · ${indexInRound} / ${totalInRound}`;

  dom.btnLearnToggle.classList.toggle('running', isRunning);
  dom.btnLearnToggle.disabled = !hasSelectedStrings;
  dom.btnLearnStep.disabled = !hasSelectedStrings;
  dom.learnToggleIcon.textContent = isRunning ? '⏸' : '▶';
  dom.learnToggleText.textContent = isRunning ? 'Pause Flash' : 'Start Flash';

  if (phase === 'gap') {
    dom.learnBigNote.textContent = '·';
    dom.learnBigNote.className = 'big-note-badge idle';
    dom.learnPosTitle.textContent = 'Next note incoming…';
    dom.learnPosSub.textContent = `Focusing on ${formatStringSelection()}`;
    return;
  }

  if (!activeNote || phase === 'idle') {
    dom.learnBigNote.textContent = '—';
    dom.learnBigNote.className = 'big-note-badge idle';
    dom.learnPosTitle.textContent = hasSelectedStrings ? 'Press Start Flash to begin' : 'Select a string to begin';
    dom.learnPosSub.textContent = hasSelectedStrings
      ? 'Each note on your selected strings will appear momentarily in random order.'
      : 'Choose one or more strings above to start a flash drill.';
    return;
  }

  if (phase === 'mystery') {
    dom.learnBigNote.textContent = '?';
    dom.learnBigNote.className = 'big-note-badge prompt';
    dom.learnPosTitle.textContent = `${activeNote.stringLabel} · ${formatFretLabel(activeNote.fret)}`;
    dom.learnPosSub.textContent = 'Name it mentally before it reveals…';
    return;
  }

  // 'revealed' or 'explore'
  const formatted = formatNote(activeNote, state.accidentalStyle);
  dom.learnBigNote.textContent = formatted;
  dom.learnBigNote.className = 'big-note-badge';
  dom.learnPosTitle.textContent = `${activeNote.stringLabel} · ${formatFretLabel(activeNote.fret)}`;
  dom.learnPosSub.textContent =
    phase === 'explore'
      ? `Manual preview · Pitch ${activeNote.sharp}${activeNote.octave} (${activeNote.freq.toFixed(1)} Hz)`
      : `Note ${indexInRound} of ${totalInRound} in Round ${round} · ${
          activeNote.isNatural ? 'Natural note' : `Enharmonic: ${activeNote.both}`
        }`;
}

function flashNextLearnNote(keepLooping) {
  if (state.selectedStrings.size === 0) return;
  const draw = state.learn.deck.next();
  if (!draw) return;
  clearLearnTimer();

  state.learn.activeNote = draw.item;
  state.learn.indexInRound = draw.indexInRound;
  state.learn.totalInRound = draw.totalInRound;
  state.learn.round = draw.round;

  const revealNote = () => {
    state.learn.phase = 'revealed';
    playNoteFeedback(draw.item);
    updateLearnReadout();
    renderFretboardState();
    animateLearnProgressBar(state.learn.flashDurationMs, 'shrink');

    // Momentarily show the note, then hide it!
    state.learn.timerId = setTimeout(() => {
      if (state.learn.isRunning && keepLooping) {
        state.learn.phase = 'gap';
        state.learn.activeNote = null;
        resetLearnProgressBar();
        updateLearnReadout();
        renderFretboardState();

        state.learn.timerId = setTimeout(() => {
          if (state.learn.isRunning) {
            flashNextLearnNote(true);
          }
        }, state.learn.gapDurationMs);
      } else {
        // Single manual momentary flash finishes cleanly
        state.learn.phase = 'idle';
        state.learn.activeNote = null;
        resetLearnProgressBar();
        updateLearnReadout();
        renderFretboardState();
      }
    }, state.learn.flashDurationMs);
  };

  if (state.learn.thinkFirst) {
    state.learn.phase = 'mystery';
    updateLearnReadout();
    renderFretboardState();
    animateLearnProgressBar(state.learn.mysteryDurationMs, 'grow');
    state.learn.timerId = setTimeout(revealNote, state.learn.mysteryDurationMs);
  } else {
    revealNote();
  }
}

function toggleLearnRunning() {
  if (state.learn.isRunning) {
    stopLearnRunning();
  } else if (state.selectedStrings.size > 0) {
    state.learn.isRunning = true;
    updateControlStates();
    flashNextLearnNote(true);
  }
}

function stopLearnRunning() {
  clearLearnTimer();
  state.learn.isRunning = false;
  state.learn.phase = 'idle';
  state.learn.activeNote = null;
  resetLearnProgressBar();
  updateControlStates();
  updateLearnReadout();
  renderFretboardState();
}

function stepLearnSingleNote() {
  // Flash the next random note momentarily (and if running, reset loop cadence cleanly)
  flashNextLearnNote(state.learn.isRunning);
}

/* ================= TEST MODE ENGINE ================= */

function clearTestAutoNext() {
  if (state.test.autoNextTimerId) {
    clearTimeout(state.test.autoNextTimerId);
    state.test.autoNextTimerId = null;
  }
}

function updateStatsUI() {
  const { correct, total, streak, bestStreak } = state.test.stats;
  dom.statScore.textContent = `${correct} / ${total}`;
  dom.statAccuracy.textContent = total === 0 ? '—' : `${Math.round((correct / total) * 100)}%`;
  dom.statStreak.textContent = String(streak);
  dom.statBest.textContent = String(bestStreak);
}

function resetStats() {
  state.test.stats.correct = 0;
  state.test.stats.total = 0;
  state.test.stats.streak = 0;
  updateStatsUI();
}

function nextQuizQuestion() {
  clearTestAutoNext();
  const draw = state.test.deck.next();
  state.test.currentQuestion = null;
  if (draw) {
    const note = draw.item;
    let direction = state.test.quizType;
    if (direction === 'mixed') {
      direction = Math.random() < 0.5 ? 'fret-to-note' : 'note-to-fret';
    }

    state.test.currentQuestion = {
      note,
      direction,
      validFrets: getMatchingFretsOnString(note.stringNumber, note.pc, state.includeOpen),
      answered: false,
      wasCorrect: null,
      userGuess: null,
    };
  }

  // Clear previous button highlight states & inputs
  for (const btn of document.querySelectorAll('.answer-btn')) {
    btn.classList.remove('selected-correct', 'selected-wrong');
  }
  dom.noteTypeInput.value = '';
  dom.fretTypeInput.value = '';
  dom.quizFeedback.classList.add('hidden');

  renderQuizPrompt();
  updateControlStates();
  renderFretboardState();
}

function renderQuizPrompt() {
  const q = state.test.currentQuestion;
  dom.btnReplayTone.disabled = !q;
  dom.btnSkipQuestion.disabled = !q;
  dom.answerPadNotes.classList.toggle('hidden', q?.direction !== 'fret-to-note');
  dom.answerPadFrets.classList.toggle('hidden', q?.direction !== 'note-to-fret');

  if (!q) {
    dom.quizDirectionTag.textContent = 'Test Mode';
    dom.quizTargetBadge.textContent = '—';
    dom.quizTargetBadge.className = 'big-note-badge idle';
    dom.quizQuestionText.textContent = 'Select a string to begin';
    dom.quizSubHint.textContent = 'Choose one or more strings above to start the quiz.';
    return;
  }

  if (q.direction === 'fret-to-note') {
    dom.quizDirectionTag.textContent = 'Given Fret → Name the Note';
    dom.quizTargetBadge.textContent = q.note.fret === 0 ? '0' : String(q.note.fret);
    dom.quizTargetBadge.className = 'big-note-badge prompt';

    if (q.note.fret === 0) {
      dom.quizQuestionText.textContent = `What note is the Open ${ORDINALS[q.note.stringNumber]} String (Fret 0)?`;
    } else {
      dom.quizQuestionText.textContent = `What note is on the ${q.note.stringLabel} string at Fret ${q.note.fret}?`;
    }
    dom.quizSubHint.textContent =
      'Look at the highlighted "?" on the fretboard and pick the matching note below.';
  } else {
    const noteLabel = formatNote(q.note, state.accidentalStyle);
    dom.quizDirectionTag.textContent = 'Given Note → Find the Fret';
    dom.quizTargetBadge.textContent = noteLabel;
    dom.quizTargetBadge.className = 'big-note-badge';

    dom.quizQuestionText.textContent = `Which fret is ${noteLabel} on the ${q.note.stringLabel} string?`;
    dom.quizSubHint.textContent =
      q.validFrets.length > 1
        ? 'Click directly on the highlighted string above or pick a fret button (both Open 0 and Fret 12 are valid!).'
        : 'Click directly on the highlighted string on the fretboard above, or select a fret number below.';
  }
}

function finalizeQuizAnswer(isCorrect, userGuess, feedbackMessage, noteToPlay) {
  const q = state.test.currentQuestion;
  if (!q || q.answered) return;

  q.answered = true;
  q.wasCorrect = isCorrect;
  q.userGuess = userGuess;

  state.test.stats.total += 1;
  if (isCorrect) {
    state.test.stats.correct += 1;
    state.test.stats.streak += 1;
    if (state.test.stats.streak > state.test.stats.bestStreak) {
      state.test.stats.bestStreak = state.test.stats.streak;
      saveState();
    }
    playNoteFeedback(noteToPlay || q.note);
  } else {
    state.test.stats.streak = 0;
    guitarAudio.playWrongCue();
  }

  updateStatsUI();
  updateControlStates();
  renderFretboardState();

  dom.quizFeedback.className = `quiz-feedback ${isCorrect ? 'correct' : 'wrong'}`;
  dom.quizFeedbackText.textContent = feedbackMessage;

  clearTestAutoNext();
  state.test.autoNextTimerId = setTimeout(
    () => {
      if (state.mode === 'test') {
        nextQuizQuestion();
      }
    },
    isCorrect ? 1150 : 2500
  );
}

function submitNoteAnswer(guessedPc) {
  const q = state.test.currentQuestion;
  if (!q || q.answered || q.direction !== 'fret-to-note') return;

  const isCorrect = guessedPc === q.note.pc;
  const trueLabel = formatNote(q.note, state.accidentalStyle);
  const guessedLabel = formatPitchClass(guessedPc, state.accidentalStyle);

  // Style clicked & true answer buttons
  for (const btn of dom.answerPadNotes.querySelectorAll('.answer-btn')) {
    const pc = Number(btn.dataset.pc);
    if (pc === q.note.pc) btn.classList.add('selected-correct');
    else if (pc === guessedPc && !isCorrect) btn.classList.add('selected-wrong');
  }

  const msg = isCorrect
    ? `Correct! ${q.note.stringLabel} · ${formatFretLabel(q.note.fret)} is ${trueLabel}.`
    : `Not quite — you chose ${guessedLabel}, while ${q.note.stringLabel} · ${formatFretLabel(q.note.fret)} is ${trueLabel}.`;

  finalizeQuizAnswer(isCorrect, guessedPc, msg, q.note);
}

function submitFretAnswer(guessedFret) {
  const q = state.test.currentQuestion;
  if (!q || q.answered || q.direction !== 'note-to-fret') return;
  const minFret = state.includeOpen ? 0 : 1;
  if (guessedFret < minFret || guessedFret > MAX_FRET) return;

  const isCorrect = q.validFrets.includes(guessedFret);
  const targetLabel = formatNote(q.note, state.accidentalStyle);
  const pickedNote = getNoteAt(q.note.stringNumber, guessedFret);

  for (const btn of dom.fretButtonsRow.querySelectorAll('.fret-answer-btn')) {
    const f = Number(btn.dataset.fret);
    if (q.validFrets.includes(f)) btn.classList.add('selected-correct');
    else if (f === guessedFret && !isCorrect) btn.classList.add('selected-wrong');
  }

  let msg;
  if (isCorrect) {
    const octaveNote =
      q.validFrets.length > 1
        ? ` (also at ${formatFretLabel(q.validFrets.find((f) => f !== guessedFret))})`
        : '';
    msg = `Correct! ${targetLabel} is at ${formatFretLabel(guessedFret)} on the ${q.note.stringLabel} string${octaveNote}.`;
  } else {
    const actualAtGuess = pickedNote ? formatNote(pickedNote, state.accidentalStyle) : '?';
    const validDesc = q.validFrets.map(formatFretLabel).join(' & ');
    msg = `Not quite — ${formatFretLabel(guessedFret)} is ${actualAtGuess}. ${targetLabel} is at ${validDesc}.`;
  }

  finalizeQuizAnswer(isCorrect, guessedFret, msg, pickedNote || q.note);
}

/* ================= INTERACTION HANDLERS ================= */

function handleFretboardCellClick(stringNumber, fret) {
  if (state.mode === 'test') {
    const q = state.test.currentQuestion;
    if (!q || q.answered || q.direction !== 'note-to-fret') return;
    if (stringNumber !== q.note.stringNumber) return;
    submitFretAnswer(fret);
    return;
  }

  // Learn Mode: when paused with a string selected, clicking a fret previews its note.
  if (!state.learn.isRunning && state.selectedStrings.size > 0) {
    clearLearnTimer();
    const note = getNoteAt(stringNumber, fret);
    if (!note) return;

    state.learn.activeNote = note;
    state.learn.phase = 'explore';
    playNoteFeedback(note);
    updateLearnReadout();
    renderFretboardState();
    animateLearnProgressBar(1400, 'shrink');

    state.learn.timerId = setTimeout(() => {
      if (!state.learn.isRunning && state.learn.phase === 'explore') {
        state.learn.activeNote = null;
        state.learn.phase = 'idle';
        resetLearnProgressBar();
        updateLearnReadout();
        renderFretboardState();
      }
    }, 1400);
  }
}

function setMode(newMode) {
  if (state.mode === newMode) return;
  state.mode = newMode;

  if (newMode === 'test') {
    stopLearnRunning();
    clearTestAutoNext();
    nextQuizQuestion();
  } else {
    clearTestAutoNext();
    updateControlStates();
    updateLearnReadout();
    renderFretboardState();
  }
}

function toggleString(stringNumber) {
  if (!state.selectedStrings.delete(stringNumber)) {
    state.selectedStrings.add(stringNumber);
  }
  saveState();
  applyPoolChange();
}

function applyPoolChange() {
  clearLearnTimer();
  clearTestAutoNext();
  rebuildDecks();

  if (state.mode === 'learn') {
    if (state.learn.isRunning && state.selectedStrings.size > 0) {
      updateControlStates();
      flashNextLearnNote(true);
    } else {
      stopLearnRunning();
    }
  } else {
    nextQuizQuestion();
  }
}

function bindEvents() {
  // Mode switching
  dom.tabLearn.addEventListener('click', () => setMode('learn'));
  dom.tabTest.addEventListener('click', () => setMode('test'));

  // Guitar tuner controls
  dom.btnTuner.addEventListener('click', toggleTunerPanel);
  dom.btnTunerToggle.addEventListener('click', toggleTunerListening);
  dom.btnTunerAuto.addEventListener('click', setTunerAutoString);
  dom.tunerModeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    setTunerMode(btn.dataset.tmode);
  });

  // Metronome controls
  dom.btnMetronome.addEventListener('click', toggleMetronomePanel);
  dom.btnMetroToggle.addEventListener('click', toggleMetronomeRunning);
  dom.btnTapTempo.addEventListener('click', handleTapTempo);

  dom.metroBpmSlider.addEventListener('input', () => {
    setMetronomeBpm(Number(dom.metroBpmSlider.value), false);
  });
  dom.metroBpmSlider.addEventListener('change', () => {
    saveState();
  });

  function bindBpmStepper(btnEl, direction) {
    let holdDelayId = null;
    let holdIntervalId = null;
    let handledByPointer = false;

    const clearHold = (shouldSave) => {
      const wasHolding = Boolean(holdDelayId || holdIntervalId);
      if (holdDelayId) {
        clearTimeout(holdDelayId);
        holdDelayId = null;
      }
      if (holdIntervalId) {
        clearInterval(holdIntervalId);
        holdIntervalId = null;
      }
      if (shouldSave && wasHolding) {
        saveState();
      }
    };

    btnEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || btnEl.disabled) return;
      handledByPointer = true;
      const step = direction * (e.shiftKey ? 5 : 1);
      setMetronomeBpm(state.metronome.bpm + step, false);

      clearHold(false);
      holdDelayId = setTimeout(() => {
        holdDelayId = null;
        holdIntervalId = setInterval(() => {
          if (btnEl.disabled) {
            clearHold(true);
            return;
          }
          setMetronomeBpm(state.metronome.bpm + step, false);
        }, 70);
      }, 360);
    });

    for (const evt of ['pointerup', 'pointercancel', 'pointerleave']) {
      btnEl.addEventListener(evt, () => clearHold(true));
    }

    btnEl.addEventListener('click', (e) => {
      if (handledByPointer) {
        handledByPointer = false;
        saveState();
        return;
      }
      const step = direction * (e.shiftKey ? 5 : 1);
      setMetronomeBpm(state.metronome.bpm + step, true);
    });
  }

  bindBpmStepper(dom.btnBpmDown, -1);
  bindBpmStepper(dom.btnBpmUp, 1);

  dom.metroTimeSigGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    setMetronomeTimeSignature(btn.dataset.timesig);
  });

  // Peek notes
  dom.btnPeek.addEventListener('click', () => {
    if (state.mode !== 'learn') return;
    state.peekNotes = !state.peekNotes;
    updateControlStates();
    renderFretboardState();
  });

  // Sound toggle
  dom.btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    guitarAudio.setEnabled(state.soundEnabled);
    saveState();
    updateControlStates();
  });

  // Note set filter
  dom.noteFilterGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.noteFilter = btn.dataset.filter;
    saveState();
    applyPoolChange();
  });

  // Accidental display style
  dom.accidentalStyleGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.accidentalStyle = btn.dataset.accidental;
    saveState();
    if (state.mode === 'test' && state.test.currentQuestion) {
      renderQuizPrompt();
    }
    updateControlStates();
    updateLearnReadout();
    renderFretboardState();
  });

  // Include Open (0)
  dom.btnIncludeOpen.addEventListener('click', () => {
    state.includeOpen = !state.includeOpen;
    saveState();
    applyPoolChange();
  });

  // Learn transport & options
  dom.btnLearnToggle.addEventListener('click', toggleLearnRunning);
  dom.btnLearnStep.addEventListener('click', stepLearnSingleNote);

  function resolveSliderMs(rawT, detents, maxMs, minMs, isPointerDrag) {
    let snapped = null;
    if (isPointerDrag) {
      snapped = detents.find((d) => Math.abs(rawT - d.t) <= SLIDER_SNAP_RADIUS_T) || null;
    } else {
      snapped = detents.find((d) => Math.abs(rawT - d.t) <= 6) || null;
    }
    return snapped ? snapped.ms : logSliderTToMs(rawT, maxMs, minMs);
  }

  dom.speedSlider.addEventListener('pointerdown', () => {
    activePointerSlider = 'speed';
  });
  dom.thinkSlider.addEventListener('pointerdown', () => {
    activePointerSlider = 'think';
  });
  window.addEventListener('pointerup', () => {
    activePointerSlider = null;
  });
  window.addEventListener('pointercancel', () => {
    activePointerSlider = null;
  });

  dom.speedSlider.addEventListener('input', () => {
    const rawT = Number(dom.speedSlider.value);
    state.learn.flashDurationMs = resolveSliderMs(
      rawT,
      SPEED_DETENTS,
      SPEED_MAX_MS,
      SPEED_MIN_MS,
      activePointerSlider === 'speed'
    );
    updateSpeedSliderUI();
  });

  dom.speedSlider.addEventListener('change', () => {
    saveState();
  });

  dom.thinkSlider.addEventListener('input', () => {
    const rawT = Number(dom.thinkSlider.value);
    state.learn.mysteryDurationMs = resolveSliderMs(
      rawT,
      THINK_DETENTS,
      THINK_MAX_MS,
      THINK_MIN_MS,
      activePointerSlider === 'think'
    );
    // Moving the slider automatically turns Show '?' First on
    if (!state.learn.thinkFirst) {
      state.learn.thinkFirst = true;
    }
    updateThinkSliderUI();
  });

  dom.thinkSlider.addEventListener('change', () => {
    saveState();
  });

  dom.btnThinkFirst.addEventListener('click', () => {
    state.learn.thinkFirst = !state.learn.thinkFirst;
    saveState();
    updateControlStates();
  });

  // Test mode controls
  dom.quizTypeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.test.quizType = btn.dataset.qtype;
    saveState();
    nextQuizQuestion();
  });

  dom.btnResetStats.addEventListener('click', resetStats);

  dom.btnReplayTone.addEventListener('click', () => {
    if (state.test.currentQuestion) {
      playNoteFeedback(state.test.currentQuestion.note);
    }
  });

  dom.btnSkipQuestion.addEventListener('click', () => nextQuizQuestion());
  dom.btnNextQuestion.addEventListener('click', () => nextQuizQuestion());

  // Typed Note form submission
  dom.noteTypeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const pc = parseNoteInput(dom.noteTypeInput.value);
    if (pc === null) {
      dom.noteTypeInput.select();
      return;
    }
    submitNoteAnswer(pc);
  });

  // Typed Fret form submission
  dom.fretTypeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = dom.fretTypeInput.value.trim();
    if (raw === '') return;
    const fret = Number(raw);
    if (!Number.isInteger(fret)) return;
    submitFretAnswer(fret);
  });

  dom.btnHelp.addEventListener('click', () => dom.welcomeDialog.showModal());
  dom.welcomeDialog.addEventListener('close', () => {
    if (!state.hasSeenWelcome) {
      state.hasSeenWelcome = true;
      saveState();
    }
    dom.btnHelp.focus({ preventScroll: true });
  });

  dom.btnFeedback.addEventListener('click', () => dom.feedbackDialog.showModal());
  dom.feedbackDialog.addEventListener('close', () => dom.btnFeedback.focus({ preventScroll: true }));

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (dom.welcomeDialog.open || dom.feedbackDialog.open) return;
    const activeElement = document.activeElement;
    const tag = activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'KeyT' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
      e.preventDefault();
      if (!state.tuner.panelOpen && !state.tuner.isListening) {
        state.tuner.panelOpen = true;
        saveState();
        updateTunerUI();
        startTuner();
      } else {
        toggleTunerListening();
      }
      return;
    }

    if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
      e.preventDefault();
      toggleMetronomeRunning();
      return;
    }

    if (
      (e.code === 'Space' || e.code === 'Enter') &&
      activeElement?.matches(
        '.string-pill, .string-badge-btn, [aria-haspopup="dialog"], #btn-tuner, #tuner-panel button, #btn-metronome, #metronome-panel button'
      )
    ) return;

    if (state.mode === 'learn') {
      if (e.code === 'Space') {
        e.preventDefault();
        toggleLearnRunning();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepLearnSingleNote();
      }
    } else if (state.mode === 'test') {
      if (
        state.test.currentQuestion?.answered &&
        (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight')
      ) {
        e.preventDefault();
        nextQuizQuestion();
      }
    }
  });
}

/* ================= INIT ================= */

function init() {
  cacheDom();
  loadSavedState();
  buildStringSelector();
  buildFretboard();
  buildAnswerPads();
  buildSpeedSliderDetents();
  buildTunerMeterTicks();
  buildTunerStringButtons();
  buildMetronomeBeatDots();
  rebuildDecks();
  bindEvents();
  updateStatsUI();
  updateControlStates();
  updateLearnReadout();
  renderFretboardState();
  if (!state.hasSeenWelcome) dom.welcomeDialog.showModal();
}

init();
