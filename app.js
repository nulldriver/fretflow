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
} from './theory.js';
import { guitarAudio } from './audio.js';
import {
  STANDARD_TUNING_STRINGS,
  METER_MAX_CENTS,
  getStandardTuningString,
  analyzeTuningPitch,
  MicrophoneTunerEngine,
} from './tuner.js';

const STORAGE_KEY = 'fretflow_prefs_v1';
const ALL_STRING_NUMBERS = STRINGS_LOW_TO_HIGH.map((str) => str.number);

// Logarithmic slider scales: slow/long on left (t=0) down to fast/short on right (t=1000)
const SPEED_MAX_MS = 5000;
const SPEED_MIN_MS = 650;

const THINK_MAX_MS = 5000;
const THINK_MIN_MS = 400;

const SLIDER_SNAP_RADIUS_T = 26;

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
  mode: 'learn', // 'learn' | 'test' | 'tuner'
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

  // Tuner mode state
  tuner: {
    targetString: 6,
    hasUserPickedString: false,
    micStatus: 'idle', // 'idle' | 'requesting' | 'listening' | 'denied' | 'unavailable'
    errorInfo: null,
    hasSignal: false,
    isHolding: false,
    rms: 0,
    analysis: null,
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
  dom.tabTuner = document.getElementById('tab-tuner');
  dom.btnPeek = document.getElementById('btn-peek');
  dom.peekLabel = document.getElementById('peek-label');
  dom.btnSound = document.getElementById('btn-sound');
  dom.soundLabel = document.getElementById('sound-label');
  dom.btnHelp = document.getElementById('btn-help');
  dom.welcomeDialog = document.getElementById('welcome-dialog');
  dom.btnFeedback = document.getElementById('btn-feedback');
  dom.feedbackDialog = document.getElementById('feedback-dialog');

  dom.controlStrip = document.getElementById('control-strip');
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

  // Tuner panel
  dom.tunerPanel = document.getElementById('tuner-panel');
  dom.tunerStringSelector = document.getElementById('tuner-string-selector');
  dom.btnTunerReference = document.getElementById('btn-tuner-reference');
  dom.tunerMicStatus = document.getElementById('tuner-mic-status');
  dom.tunerMicStatusText = document.getElementById('tuner-mic-status-text');
  dom.tunerAlert = document.getElementById('tuner-alert');
  dom.tunerAlertTitle = document.getElementById('tuner-alert-title');
  dom.tunerAlertMessage = document.getElementById('tuner-alert-message');
  dom.tunerMeterCard = document.getElementById('tuner-meter-card');
  dom.tunerTargetSummary = document.getElementById('tuner-target-summary');
  dom.tunerDetectedBadge = document.getElementById('tuner-detected-badge');
  dom.tunerDirectionPill = document.getElementById('tuner-direction-pill');
  dom.tunerCentsReadout = document.getElementById('tuner-cents-readout');
  dom.tunerPitchDetail = document.getElementById('tuner-pitch-detail');
  dom.tunerClosestReadout = document.getElementById('tuner-closest-readout');
  dom.tunerClosestValue = document.getElementById('tuner-closest-value');
  dom.tunerGauge = document.getElementById('tuner-gauge');
  dom.tunerGaugeTicks = document.getElementById('tuner-gauge-ticks');
  dom.tunerGaugeFill = document.getElementById('tuner-gauge-fill');
  dom.tunerGaugeNeedle = document.getElementById('tuner-gauge-needle');
  dom.btnTunerMic = document.getElementById('btn-tuner-mic');
  dom.tunerMicBtnText = document.getElementById('tuner-mic-btn-text');
  dom.tunerSignalLabel = document.getElementById('tuner-signal-label');
  dom.tunerSignalFill = document.getElementById('tuner-signal-fill');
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
    if (ALL_STRING_NUMBERS.includes(Number(saved.tunerTargetString))) {
      state.tuner.targetString = Number(saved.tunerTargetString);
      state.tuner.hasUserPickedString = true;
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
        tunerTargetString: state.tuner.hasUserPickedString ? state.tuner.targetString : undefined,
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
      if (state.mode === 'tuner') {
        selectTunerString(str.number);
      } else {
        toggleString(str.number);
      }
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

function buildTunerUI() {
  dom.tunerStringSelector.innerHTML = '';
  for (const str of STANDARD_TUNING_STRINGS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'string-pill tuner-string-pill';
    btn.dataset.string = String(str.stringNumber);
    const nameLabel =
      str.stringNumber === 6
        ? 'Low E'
        : str.stringNumber === 1
          ? 'High e'
          : str.shortName;
    btn.innerHTML = `<span class="str-num">${str.stringNumber}</span><span>${nameLabel}</span><span class="tuner-str-freq">${str.noteWithOctave}</span>`;
    btn.addEventListener('click', () => selectTunerString(str.stringNumber));
    dom.tunerStringSelector.appendChild(btn);
  }

  dom.tunerGaugeTicks.innerHTML = '';
  for (const centsTick of [-40, -30, -25, -20, -10, 10, 20, 25, 30, 40]) {
    const tick = document.createElement('span');
    const isMajor = Math.abs(centsTick) === 25;
    tick.className = `tuner-gauge-tick${isMajor ? ' major' : ''}`;
    const pct = 50 + (centsTick / METER_MAX_CENTS) * 47;
    tick.style.setProperty('--tick-pct', `${pct.toFixed(2)}%`);
    dom.tunerGaugeTicks.appendChild(tick);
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
  const isTest = state.mode === 'test';
  const isTuner = state.mode === 'tuner';

  dom.tabLearn.classList.toggle('active', isLearn);
  dom.tabLearn.setAttribute('aria-selected', String(isLearn));
  dom.tabTest.classList.toggle('active', isTest);
  dom.tabTest.setAttribute('aria-selected', String(isTest));
  dom.tabTuner.classList.toggle('active', isTuner);
  dom.tabTuner.setAttribute('aria-selected', String(isTuner));

  dom.controlStrip.classList.toggle('hidden', isTuner);
  dom.learnPanel.classList.toggle('hidden', !isLearn);
  dom.testPanel.classList.toggle('hidden', !isTest);
  dom.tunerPanel.classList.toggle('hidden', !isTuner);

  // Peek toggle (only active in Learn Mode)
  dom.btnPeek.disabled = !isLearn;
  dom.btnPeek.classList.toggle('active', isLearn && state.peekNotes);
  dom.peekLabel.textContent = isLearn && state.peekNotes ? 'Peeking Notes' : 'Peek Notes';

  // Sound toggle
  dom.btnSound.classList.toggle('active', state.soundEnabled);
  dom.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
  dom.soundLabel.textContent = state.soundEnabled ? 'Sound On' : 'Muted';

  // String selector pills (practice)
  for (const btn of dom.stringSelector.querySelectorAll('.string-pill')) {
    const val = btn.dataset.string;
    const isSelectAll = val === 'all';
    const selected = isSelectAll
      ? state.selectedStrings.size === STRINGS.length
      : state.selectedStrings.has(Number(val));
    btn.classList.toggle('active', selected);
    if (!isSelectAll) btn.setAttribute('aria-pressed', String(selected));
  }

  // Tuner target string pills
  for (const btn of dom.tunerStringSelector.querySelectorAll('.tuner-string-pill')) {
    const selected = Number(btn.dataset.string) === state.tuner.targetString;
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-pressed', String(selected));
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
  dom.activeStringBadge.classList.toggle('tuner-focus', isTuner);

  if (isTuner) {
    const target = getStandardTuningString(state.tuner.targetString);
    dom.activeStringBadge.textContent = `Tuning: ${target.label} (${target.noteWithOctave} · ${target.freq.toFixed(1)} Hz)`;
    dom.fretboardHint.textContent =
      state.tuner.micStatus === 'listening'
        ? `Pluck the open ${target.label} string cleanly and adjust until centered at 0¢`
        : 'Select a string below or on the neck, then start the microphone to check your tuning';
    return;
  }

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
  const isTest = state.mode === 'test';
  const isTuner = state.mode === 'tuner';
  const q = state.test.currentQuestion;
  const canExplore = isLearn && !state.learn.isRunning && state.selectedStrings.size > 0;
  const tunerLockedInTune = Boolean(
    isTuner && state.tuner.micStatus === 'listening' && state.tuner.hasSignal && state.tuner.analysis?.isInTune
  );

  for (const str of STRINGS) {
    const row = stringRowMap.get(str.number);
    const badge = stringBadgeMap.get(str.number);
    let isFocused = false;
    if (isTuner) {
      isFocused = str.number === state.tuner.targetString;
    } else if (isTest && q) {
      isFocused = q.note.stringNumber === str.number;
    } else {
      isFocused = state.selectedStrings.has(str.number);
    }

    row.classList.toggle('focused', isFocused);
    row.classList.toggle('dimmed', !isFocused);
    row.classList.toggle('tuner-in-tune', isTuner && isFocused && tunerLockedInTune);
    badge.title = isTuner
      ? `Select string ${str.number} to tune`
      : `Toggle string ${str.number} for practice`;
    badge.setAttribute(
      'aria-pressed',
      String(isTuner ? str.number === state.tuner.targetString : state.selectedStrings.has(str.number))
    );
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
    if (isTuner) {
      clickable = fret === 0;
    } else if (canExplore) {
      clickable = true;
    } else if (isTest && q && !q.answered && q.direction === 'note-to-fret') {
      clickable = sNum === q.note.stringNumber && fret >= minFret;
    }
    cell.classList.toggle('clickable', clickable);
  }

  // 0. Tuner Mode Open-String Reference & Target Pucks
  if (isTuner) {
    for (const target of STANDARD_TUNING_STRINGS) {
      const entry = cellMap.get(`${target.stringNumber}:0`);
      if (!entry) continue;
      entry.puck.textContent = target.noteWithOctave;
      if (target.stringNumber === state.tuner.targetString) {
        if (tunerLockedInTune) {
          entry.puck.className = 'note-puck correct visible';
        } else if (state.tuner.micStatus === 'listening') {
          entry.puck.className = 'note-puck quiz-target visible';
        } else {
          entry.puck.className = 'note-puck flash visible';
        }
      } else {
        entry.puck.className = 'note-puck peek visible';
      }
    }
    return;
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
  if (isTest && q) {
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

/* ================= TUNER MODE ENGINE ================= */

const tunerEngine = new MicrophoneTunerEngine({
  onStateChange(status, errorInfo) {
    state.tuner.micStatus = status;
    state.tuner.errorInfo = errorInfo;
    if (status !== 'listening') {
      state.tuner.hasSignal = false;
      state.tuner.isHolding = false;
      state.tuner.rms = 0;
      state.tuner.analysis = null;
    }
    updateControlStates();
    updateTunerUI();
    renderFretboardState();
  },

  onPitchUpdate({ hasSignal, isHolding, frequency, rms }) {
    const prevInTune = Boolean(state.tuner.hasSignal && state.tuner.analysis?.isInTune);
    state.tuner.hasSignal = hasSignal;
    state.tuner.isHolding = isHolding;
    state.tuner.rms = rms;
    state.tuner.analysis =
      hasSignal && frequency !== null
        ? analyzeTuningPitch(frequency, state.tuner.targetString)
        : null;

    const nextInTune = Boolean(state.tuner.hasSignal && state.tuner.analysis?.isInTune);
    updateTunerUI();
    if (prevInTune !== nextInTune && state.mode === 'tuner') {
      renderFretboardState();
    }
  },
});

function selectTunerString(stringNumber) {
  if (!ALL_STRING_NUMBERS.includes(Number(stringNumber))) return;
  state.tuner.targetString = Number(stringNumber);
  state.tuner.hasUserPickedString = true;

  if (state.tuner.hasSignal && state.tuner.analysis?.frequency) {
    state.tuner.analysis = analyzeTuningPitch(
      state.tuner.analysis.frequency,
      state.tuner.targetString
    );
  }

  saveState();
  updateControlStates();
  updateTunerUI();
  renderFretboardState();
}

function playTunerReferenceTone() {
  if (tunerEngine.isListening() || tunerEngine.isBusy()) {
    stopTunerMicrophone();
  }
  const openNote = getNoteAt(state.tuner.targetString, 0);
  playNoteFeedback(openNote);
}

async function toggleTunerMicrophone() {
  if (tunerEngine.isBusy()) return;
  if (tunerEngine.isListening()) {
    tunerEngine.stop();
  } else {
    await tunerEngine.start();
  }
}

function stopTunerMicrophone() {
  tunerEngine.stop();
}

function updateTunerUI() {
  const target = getStandardTuningString(state.tuner.targetString);
  const { micStatus, errorInfo, hasSignal, isHolding, rms, analysis } = state.tuner;

  dom.tunerTargetSummary.textContent = `Target: ${target.label} (${target.noteWithOctave} · ${target.freq.toFixed(1)} Hz)`;

  // Microphone status pill & primary CTA button
  if (micStatus === 'listening') {
    dom.tunerMicStatus.className = 'tuner-mic-pill listening';
    dom.tunerMicStatusText.textContent = 'Listening · Live';
    dom.btnTunerMic.disabled = false;
    dom.btnTunerMic.classList.add('running');
    dom.tunerMicBtnText.textContent = 'Stop Microphone';
  } else if (micStatus === 'requesting') {
    dom.tunerMicStatus.className = 'tuner-mic-pill requesting';
    dom.tunerMicStatusText.textContent = 'Requesting Access…';
    dom.btnTunerMic.disabled = true;
    dom.btnTunerMic.classList.remove('running');
    dom.tunerMicBtnText.textContent = 'Waiting for Permission…';
  } else if (micStatus === 'denied' || micStatus === 'unavailable') {
    dom.tunerMicStatus.className = 'tuner-mic-pill error';
    dom.tunerMicStatusText.textContent =
      micStatus === 'denied' ? 'Access Blocked' : 'Mic Unavailable';
    dom.btnTunerMic.disabled = false;
    dom.btnTunerMic.classList.remove('running');
    dom.tunerMicBtnText.textContent = 'Try Again';
  } else {
    dom.tunerMicStatus.className = 'tuner-mic-pill';
    dom.tunerMicStatusText.textContent = 'Mic Off';
    dom.btnTunerMic.disabled = false;
    dom.btnTunerMic.classList.remove('running');
    dom.tunerMicBtnText.textContent = 'Start Microphone';
  }

  // Error / permission guidance alert
  if ((micStatus === 'denied' || micStatus === 'unavailable') && errorInfo) {
    dom.tunerAlert.classList.remove('hidden');
    dom.tunerAlertTitle.textContent = errorInfo.title;
    dom.tunerAlertMessage.textContent = errorInfo.message;
  } else {
    dom.tunerAlert.classList.add('hidden');
  }

  // Input signal meter
  if (micStatus === 'listening') {
    const signalPct = Math.min(100, Math.round(Math.sqrt(Math.min(rms / 0.15, 1)) * 100));
    dom.tunerSignalFill.style.width = `${signalPct}%`;
    dom.tunerSignalLabel.textContent = hasSignal
      ? isHolding
        ? 'Holding last note'
        : 'Pitch locked'
      : 'Listening for pluck…';
  } else {
    dom.tunerSignalFill.style.width = '0%';
    dom.tunerSignalLabel.textContent = 'Inactive';
  }

  // Reset readout & gauge when not actively detecting a pitch
  if (micStatus !== 'listening' || !hasSignal || !analysis) {
    dom.tunerMeterCard.classList.remove('in-tune');
    dom.tunerDetectedBadge.textContent = '—';
    dom.tunerDetectedBadge.className = 'big-note-badge idle';
    dom.tunerCentsReadout.textContent = '—';
    dom.tunerClosestReadout.classList.remove('mismatch');
    dom.tunerClosestValue.textContent = '—';

    dom.tunerGauge.className = 'tuner-gauge-track idle';
    dom.tunerGauge.setAttribute('aria-valuenow', '0');
    dom.tunerGauge.setAttribute(
      'aria-valuetext',
      micStatus === 'listening' ? 'Waiting for guitar note' : 'Microphone off'
    );
    dom.tunerGaugeFill.style.left = '50%';
    dom.tunerGaugeFill.style.width = '0%';
    dom.tunerGaugeNeedle.style.setProperty('--needle-pct', '50%');

    if (micStatus === 'listening') {
      dom.tunerDirectionPill.textContent = 'Listening…';
      dom.tunerDirectionPill.className = 'tuner-direction-pill listening';
      dom.tunerPitchDetail.textContent = `Pluck the open ${target.label} string (${target.noteWithOctave} · ${target.freq.toFixed(1)} Hz) cleanly near your microphone.`;
    } else if (micStatus === 'requesting') {
      dom.tunerDirectionPill.textContent = 'Allow Microphone';
      dom.tunerDirectionPill.className = 'tuner-direction-pill';
      dom.tunerPitchDetail.textContent =
        'Confirm microphone permission in your browser prompt to start live pitch detection.';
    } else if (micStatus === 'denied' || micStatus === 'unavailable') {
      dom.tunerDirectionPill.textContent =
        micStatus === 'denied' ? 'Permission Blocked' : 'Mic Unavailable';
      dom.tunerDirectionPill.className = 'tuner-direction-pill';
      dom.tunerPitchDetail.textContent =
        'Use Play Reference above to tune by ear, or resolve microphone access and click Try Again.';
    } else {
      dom.tunerDirectionPill.textContent = 'Mic Off';
      dom.tunerDirectionPill.className = 'tuner-direction-pill idle';
      dom.tunerPitchDetail.textContent = `Click Start Microphone to tune ${target.label} (${target.noteWithOctave} · ${target.freq.toFixed(1)} Hz), or click Play Reference.`;
    }
    return;
  }

  // Active pitch reading
  const badgeStyle = state.accidentalStyle === 'both' ? 'sharp' : state.accidentalStyle;
  const noteName = formatPitchClass(analysis.detectedNote.pc, badgeStyle);
  dom.tunerDetectedBadge.textContent = `${noteName}${analysis.detectedNote.octave}`;
  dom.tunerDetectedBadge.className = `big-note-badge ${analysis.isInTune ? 'in-tune' : 'flat-sharp'}`;
  dom.tunerMeterCard.classList.toggle('in-tune', analysis.isInTune);

  const absCents = Math.abs(analysis.roundedCents);
  const centsSign = analysis.roundedCents > 0 ? '+' : analysis.roundedCents < 0 ? '−' : '';
  dom.tunerCentsReadout.textContent =
    analysis.roundedCents === 0 ? '0¢' : `${centsSign}${absCents}¢`;

  if (analysis.direction === 'in-tune') {
    dom.tunerDirectionPill.textContent = '✓ In Tune';
    dom.tunerDirectionPill.className = 'tuner-direction-pill in-tune';
  } else if (analysis.direction === 'flat') {
    dom.tunerDirectionPill.textContent = analysis.isFarOff
      ? '♭ Far Flat · Tune Up ↑'
      : '♭ Flat · Tune Up ↑';
    dom.tunerDirectionPill.className = 'tuner-direction-pill flat';
  } else {
    dom.tunerDirectionPill.textContent = analysis.isFarOff
      ? '♯ Far Sharp · Tune Down ↓'
      : '♯ Sharp · Tune Down ↓';
    dom.tunerDirectionPill.className = 'tuner-direction-pill sharp';
  }

  const enharmonicHint = !analysis.detectedNote.isNatural
    ? ` (${analysis.detectedNote.both}${analysis.detectedNote.octave})`
    : '';
  dom.tunerPitchDetail.textContent = `Detected ${analysis.frequency.toFixed(1)} Hz${enharmonicHint} · Target ${analysis.targetString.noteWithOctave} (${analysis.targetString.freq.toFixed(1)} Hz)`;

  const closestDesc = `${analysis.closestString.label} (${analysis.closestString.noteWithOctave})`;
  dom.tunerClosestReadout.classList.toggle('mismatch', !analysis.matchesClosestString);
  dom.tunerClosestValue.textContent = analysis.matchesClosestString
    ? closestDesc
    : `${closestDesc} — differs from selected ${analysis.targetString.label}`;

  // Position visual cents meter needle & deviation fill bar (-50¢ .. 0¢ .. +50¢)
  const pct = 50 + (analysis.clampedCents / METER_MAX_CENTS) * 47;
  dom.tunerGaugeNeedle.style.setProperty('--needle-pct', `${pct.toFixed(2)}%`);

  if (pct < 50) {
    dom.tunerGaugeFill.style.left = `${pct.toFixed(2)}%`;
    dom.tunerGaugeFill.style.width = `${(50 - pct).toFixed(2)}%`;
  } else {
    dom.tunerGaugeFill.style.left = '50%';
    dom.tunerGaugeFill.style.width = `${(pct - 50).toFixed(2)}%`;
  }

  dom.tunerGauge.className = `tuner-gauge-track active ${analysis.direction}${analysis.isFarOff ? ' far-off' : ''}`;
  dom.tunerGauge.setAttribute('aria-valuenow', String(Math.round(analysis.clampedCents)));
  dom.tunerGauge.setAttribute(
    'aria-valuetext',
    `${
      analysis.isInTune ? 'In tune' : `${absCents} cents ${analysis.direction}`
    }, detected ${noteName}${analysis.detectedNote.octave}, closest string ${analysis.closestString.label}`
  );
}

/* ================= INTERACTION HANDLERS ================= */

function handleFretboardCellClick(stringNumber, fret) {
  if (state.mode === 'tuner') {
    if (fret !== 0) return;
    selectTunerString(stringNumber);
    if (!tunerEngine.isListening()) {
      playTunerReferenceTone();
    }
    return;
  }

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
  const prevMode = state.mode;
  state.mode = newMode;

  if (prevMode === 'tuner') {
    stopTunerMicrophone();
  }

  if (newMode === 'test') {
    stopLearnRunning();
    clearTestAutoNext();
    nextQuizQuestion();
  } else if (newMode === 'tuner') {
    stopLearnRunning();
    clearTestAutoNext();
    if (!state.tuner.hasUserPickedString && state.selectedStrings.size === 1) {
      state.tuner.targetString = [...state.selectedStrings][0];
    }
    updateControlStates();
    updateTunerUI();
    renderFretboardState();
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
  } else if (state.mode === 'test') {
    nextQuizQuestion();
  } else {
    updateControlStates();
    updateTunerUI();
    renderFretboardState();
  }
}

function bindEvents() {
  // Mode switching
  dom.tabLearn.addEventListener('click', () => setMode('learn'));
  dom.tabTest.addEventListener('click', () => setMode('test'));
  dom.tabTuner.addEventListener('click', () => setMode('tuner'));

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
    updateTunerUI();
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

  // Tuner mode controls
  dom.btnTunerMic.addEventListener('click', () => {
    toggleTunerMicrophone();
  });
  dom.btnTunerReference.addEventListener('click', () => {
    playTunerReferenceTone();
  });
  window.addEventListener('pagehide', () => {
    stopTunerMicrophone();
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
    if (
      (e.code === 'Space' || e.code === 'Enter') &&
      activeElement?.matches('.string-pill, .string-badge-btn, [aria-haspopup="dialog"]')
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
    } else if (state.mode === 'tuner') {
      if (e.code === 'Space') {
        if (activeElement?.matches('button:not(#btn-tuner-mic)')) return;
        e.preventDefault();
        toggleTunerMicrophone();
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key >= '1' && e.key <= '6') {
        e.preventDefault();
        selectTunerString(Number(e.key));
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
  buildTunerUI();
  buildSpeedSliderDetents();
  rebuildDecks();
  bindEvents();
  updateStatsUI();
  updateControlStates();
  updateLearnReadout();
  updateTunerUI();
  renderFretboardState();
  if (!state.hasSeenWelcome) dom.welcomeDialog.showModal();
}

init();
