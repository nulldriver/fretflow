import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppFooter } from './components/AppFooter';
import { FilterToolbar } from './components/FilterToolbar';
import { FretboardStage } from './components/FretboardStage';
import { LearnDeck } from './components/LearnDeck';
import { MetronomeView } from './components/MetronomeView';
import { PracticeView } from './components/PracticeView';
import { SettingsModal } from './components/SettingsModal';
import { TestDeck } from './components/TestDeck';
import { TopBar } from './components/TopBar';
import { TunerView } from './components/TunerView';
import type { AppView } from './data/presets';
import type { FretNote } from './engine/theory';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useLearnDrill } from './hooks/useLearnDrill';
import { useMetronome, type MetronomeTick } from './hooks/useMetronome';
import { usePersistentPrefs } from './hooks/usePersistentPrefs';
import { usePracticeRoutine } from './hooks/usePracticeRoutine';
import { useQuiz } from './hooks/useQuiz';
import { useRoutineLibrary } from './hooks/useRoutineLibrary';
import { useTuner } from './hooks/useTuner';

export interface AppProps {
  readonly initialView?: AppView;
}

function parseHashView(fallback: AppView): AppView {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (
    hash === 'practice' ||
    hash === 'test' ||
    hash === 'tuner' ||
    hash === 'metronome' ||
    hash === 'learn'
  ) {
    return hash;
  }
  return fallback;
}

export const App: React.FC<AppProps> = ({ initialView = 'learn' }) => {
  const { prefs, updatePrefs } = usePersistentPrefs();
  const [activeView, setActiveView] = useState<AppView>(() => parseHashView(initialView));
  const [peekNotes, setPeekNotes] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(() => !prefs.hasSeenWelcome);
  const [settingsDefaultAbout, setSettingsDefaultAbout] = useState(() => !prefs.hasSeenWelcome);
  const [settingsSession, setSettingsSession] = useState(0);

  const [practiceAccentBeat1, setPracticeAccentBeat1] = useState(false);
  const [countInEnabled, setCountInEnabled] = useState(true);
  const [guideToneEnabled, setGuideToneEnabled] = useState(true);
  const [routinePeekNotes, setRoutinePeekNotes] = useState(false);
  const [routineEditorOpen, setRoutineEditorOpen] = useState(false);

  const needleRef = useRef<HTMLDivElement | null>(null);
  const levelFillRef = useRef<HTMLDivElement | null>(null);
  const routineTickRef = useRef<((tick: MetronomeTick) => void) | null>(null);
  const activeViewRef = useRef<AppView>(activeView);
  activeViewRef.current = activeView;

  const routineLibrary = useRoutineLibrary();

  const learn = useLearnDrill({
    selectedStrings: prefs.selectedStrings,
    noteFilter: prefs.noteFilter,
    flashDurationMs: prefs.flashDurationMs,
    recallMs: prefs.recallMs,
  });

  const quiz = useQuiz({
    selectedStrings: prefs.selectedStrings,
    noteFilter: prefs.noteFilter,
    accidentalStyle: prefs.accidentalStyle,
    quizType: prefs.quizType,
    active: activeView === 'test',
  });

  const tuner = useTuner({
    preset: prefs.tunerPreset,
    mode: prefs.tunerMode,
    accidentalStyle: prefs.accidentalStyle,
    needleRef,
    levelFillRef,
  });

  const handleBpmChange = useCallback(
    (metroBpm: number) => {
      updatePrefs({ metroBpm });
    },
    [updatePrefs],
  );

  const handleMetronomeVisualTick = useCallback((tick: MetronomeTick) => {
    if (activeViewRef.current === 'practice') {
      routineTickRef.current?.(tick);
    }
  }, []);

  const metronome = useMetronome({
    bpm: prefs.metroBpm,
    timeSignature: prefs.metroTimeSig,
    subdivision: prefs.metroSubdiv,
    accentBeat1: activeView === 'practice' ? practiceAccentBeat1 : prefs.metroAccentBeat1,
    onBpmChange: handleBpmChange,
    onVisualTick: handleMetronomeVisualTick,
  });

  const practiceRoutine = usePracticeRoutine({
    routine: routineLibrary.activeRoutine,
    accidentalStyle: prefs.accidentalStyle,
    timeSignature: prefs.metroTimeSig,
    subdivision: prefs.metroSubdiv,
    countInEnabled,
    guideToneEnabled,
    onStartMetronome: metronome.start,
    onStopMetronome: metronome.stop,
    onRestartWithBpm: metronome.restartWithBpm,
    onTransitionBpm: metronome.transitionBpmAt,
    onSetBpm: metronome.setBpm,
  });

  routineTickRef.current = practiceRoutine.handleMetronomeTick;

  const handleSelectView = useCallback(
    (nextView: AppView) => {
      if (nextView !== 'learn' && learn.drill.isRunning) {
        learn.stop();
      }
      if (nextView !== 'tuner' && tuner.isListening) {
        tuner.stopMic();
      }
      if (nextView !== 'practice') {
        setRoutineEditorOpen(false);
        if (practiceRoutine.isActive) {
          practiceRoutine.stop();
        }
      }
      if (nextView === 'practice' && metronome.isRunning && !practiceRoutine.isActive) {
        metronome.stop();
      }
      setActiveView(nextView);
      const nextHash = `#/${nextView}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    },
    [learn, tuner, practiceRoutine, metronome],
  );

  // Sync browser back/forward hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashView('learn');
      handleSelectView(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [handleSelectView]);

  const handleToggleString = useCallback(
    (stringNumber: number) => {
      const current = new Set(prefs.selectedStrings);
      if (current.has(stringNumber)) {
        if (current.size <= 1) return;
        current.delete(stringNumber);
      } else {
        current.add(stringNumber);
      }
      updatePrefs({ selectedStrings: Array.from(current) });
    },
    [prefs.selectedStrings, updatePrefs],
  );

  const handleSelectAllStrings = useCallback(() => {
    updatePrefs({ selectedStrings: [1, 2, 3, 4, 5, 6] });
  }, [updatePrefs]);

  const handleFretClick = useCallback(
    (note: FretNote) => {
      if (activeView === 'test') {
        quiz.submitFretAnswer(note.fret, note.stringNumber);
      } else {
        learn.inspectFret(note);
      }
    },
    [activeView, learn, quiz],
  );

  const handleOpenSettings = useCallback(() => {
    setSettingsDefaultAbout(false);
    setSettingsSession((prev) => prev + 1);
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    if (!prefs.hasSeenWelcome) {
      updatePrefs({ hasSeenWelcome: true });
    }
  }, [prefs.hasSeenWelcome, updatePrefs]);

  useKeyboardShortcuts({
    activeView,
    dialogOpen: settingsOpen || routineEditorOpen,
    testAnswered: Boolean(quiz.question?.answered),
    onToggleLearn: learn.toggleRun,
    onStepLearn: learn.stepNext,
    onNextQuiz: quiz.nextQuestion,
    onToggleTunerMic: tuner.toggleMic,
    onToggleMetronome: metronome.toggleRunning,
    onToggleRoutine: practiceRoutine.toggleRun,
    onNextRoutineStep: practiceRoutine.nextSegment,
    onPrevRoutineStep: practiceRoutine.prevSegment,
  });

  const isFretboardView = activeView === 'learn' || activeView === 'test';

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-6 pt-5 pb-9">
      <TopBar
        activeView={activeView}
        soundEnabled={prefs.soundEnabled}
        practiceRunning={practiceRoutine.isActive}
        metronomeRunning={metronome.isRunning}
        tunerListening={tuner.isListening}
        onSelectView={handleSelectView}
        onToggleSound={() => updatePrefs({ soundEnabled: !prefs.soundEnabled })}
        onOpenSettings={handleOpenSettings}
      />

      {activeView === 'practice' && (
        <main>
          <PracticeView
            bpm={prefs.metroBpm}
            timeSignature={prefs.metroTimeSig}
            subdivision={prefs.metroSubdiv}
            accentBeat1={practiceAccentBeat1}
            countInEnabled={countInEnabled}
            guideToneEnabled={guideToneEnabled}
            accidentalStyle={prefs.accidentalStyle}
            fretboardWood={prefs.fretboardWood}
            isRunning={metronome.isRunning}
            activeBeatIndex={metronome.activeBeatIndex}
            routines={routineLibrary.routines}
            activeRoutine={routineLibrary.activeRoutine}
            routineSegments={practiceRoutine.segments}
            currentRoutineSegment={practiceRoutine.currentSegment}
            routineState={practiceRoutine.state}
            routinePeekNotes={routinePeekNotes}
            onStepBpm={metronome.stepBpm}
            onChangeTimeSig={(metroTimeSig) => updatePrefs({ metroTimeSig })}
            onChangeSubdivision={(metroSubdiv) => updatePrefs({ metroSubdiv })}
            onToggleAccentBeat1={() => setPracticeAccentBeat1((prev) => !prev)}
            onToggleCountIn={() => setCountInEnabled((prev) => !prev)}
            onToggleGuideTone={() => setGuideToneEnabled((prev) => !prev)}
            onToggleRoutinePeek={() => setRoutinePeekNotes((prev) => !prev)}
            onSelectRoutine={routineLibrary.selectRoutine}
            onCreateRoutine={(routine) => {
              routineLibrary.createRoutine(routine);
            }}
            onUpdateRoutine={(routine) => {
              const isEditingActive = routine.id === routineLibrary.activeRoutineId;
              if (isEditingActive && practiceRoutine.isActive) {
                practiceRoutine.stop();
              }
              const updated = routineLibrary.updateRoutine(routine);
              if (isEditingActive && updated) {
                const roundIdx = Math.min(
                  practiceRoutine.state.tempoRoundIndex,
                  Math.max(0, updated.tempoLevels.length - 1),
                );
                const nextBpm = updated.tempoLevels[roundIdx];
                if (nextBpm !== undefined) {
                  metronome.setBpm(nextBpm);
                }
              }
            }}
            onDuplicateRoutine={(id) => {
              routineLibrary.duplicateRoutine(id);
            }}
            onDeleteRoutine={routineLibrary.deleteRoutine}
            onRestoreDefaultRoutine={routineLibrary.restoreDefaultRoutine}
            onToggleRoutineRun={practiceRoutine.toggleRun}
            onRestartRoutine={practiceRoutine.restart}
            onPrevRoutineSegment={practiceRoutine.prevSegment}
            onNextRoutineSegment={practiceRoutine.nextSegment}
            onSelectRoutineSegment={practiceRoutine.selectSegment}
            onSelectRoutineTempoRound={practiceRoutine.selectTempoRound}
            onInspectRoutineFret={practiceRoutine.inspectFret}
            onRoutineEditorOpenChange={setRoutineEditorOpen}
          />
        </main>
      )}

      {isFretboardView && (
        <main className="flex flex-col gap-4">
          <FilterToolbar
            noteFilter={prefs.noteFilter}
            accidentalStyle={prefs.accidentalStyle}
            peekNotes={peekNotes}
            peekDisabled={activeView === 'test'}
            onChangeNoteFilter={(noteFilter) => updatePrefs({ noteFilter })}
            onChangeAccidental={(accidentalStyle) => updatePrefs({ accidentalStyle })}
            onTogglePeek={() => setPeekNotes((prev) => !prev)}
          />

          <FretboardStage
            mode={activeView}
            selectedStrings={prefs.selectedStrings}
            noteFilter={prefs.noteFilter}
            accidentalStyle={prefs.accidentalStyle}
            fretboardWood={prefs.fretboardWood}
            peekNotes={peekNotes}
            learnRunning={learn.drill.isRunning}
            learnPhase={learn.drill.phase}
            learnActiveNote={learn.drill.activeNote}
            quizQuestion={quiz.question}
            pluckedStringNumber={
              activeView === 'test' ? quiz.pluckedStringNumber : learn.drill.pluckedStringNumber
            }
            pluckSeq={activeView === 'test' ? quiz.pluckSeq : learn.drill.pluckSeq}
            onToggleString={handleToggleString}
            onSelectAllStrings={handleSelectAllStrings}
            onFretClick={handleFretClick}
          />

          {activeView === 'learn' ? (
            <LearnDeck
              drill={learn.drill}
              accidentalStyle={prefs.accidentalStyle}
              flashDurationMs={prefs.flashDurationMs}
              recallMs={prefs.recallMs}
              onToggleRun={learn.toggleRun}
              onStepNext={learn.stepNext}
              onChangeFlashPace={(flashDurationMs) => updatePrefs({ flashDurationMs })}
              onChangeRecallDelay={(recallMs) => updatePrefs({ recallMs })}
            />
          ) : (
            <TestDeck
              quizType={prefs.quizType}
              question={quiz.question}
              stats={quiz.stats}
              noteFilter={prefs.noteFilter}
              accidentalStyle={prefs.accidentalStyle}
              onChangeQuizType={(quizType) => updatePrefs({ quizType })}
              onSubmitNote={quiz.submitNoteAnswer}
              onSubmitFret={(fret) => quiz.submitFretAnswer(fret)}
              onReplayTone={quiz.replayTone}
              onNextQuestion={quiz.nextQuestion}
              onResetStats={quiz.resetStats}
            />
          )}
        </main>
      )}

      {activeView === 'tuner' && (
        <main>
          <TunerView
            preset={prefs.tunerPreset}
            mode={prefs.tunerMode}
            accidentalStyle={prefs.accidentalStyle}
            isListening={tuner.isListening}
            isStarting={tuner.isStarting}
            autoString={tuner.autoString}
            lockedIndex={tuner.lockedIndex}
            tunedKeys={tuner.tunedKeys}
            readout={tuner.readout}
            needleRef={needleRef}
            levelFillRef={levelFillRef}
            onChangePreset={(tunerPreset) => {
              tuner.resetLockForPreset();
              updatePrefs({ tunerPreset });
            }}
            onChangeMode={(tunerMode) => updatePrefs({ tunerMode })}
            onToggleMic={tuner.toggleMic}
            onEnableAutoString={tuner.enableAutoString}
            onSelectStringCard={tuner.selectStringTarget}
            onSelectChromaticCard={tuner.playChromaticReference}
          />
        </main>
      )}

      {activeView === 'metronome' && (
        <main>
          <MetronomeView
            bpm={prefs.metroBpm}
            timeSignature={prefs.metroTimeSig}
            subdivision={prefs.metroSubdiv}
            accentBeat1={prefs.metroAccentBeat1}
            isRunning={metronome.isRunning}
            activeBeatIndex={metronome.activeBeatIndex}
            onToggleRun={metronome.toggleRunning}
            onTapTempo={metronome.tapTempo}
            onSetBpm={metronome.setBpm}
            onStepBpm={metronome.stepBpm}
            onChangeTimeSig={(metroTimeSig) => updatePrefs({ metroTimeSig })}
            onChangeSubdivision={(metroSubdiv) => updatePrefs({ metroSubdiv })}
            onToggleAccentBeat1={() => updatePrefs({ metroAccentBeat1: !prefs.metroAccentBeat1 })}
          />
        </main>
      )}

      <AppFooter />

      <SettingsModal
        key={settingsSession}
        open={settingsOpen}
        fretboardWood={prefs.fretboardWood}
        defaultAboutOpen={settingsDefaultAbout}
        defaultFretboardOpen={!settingsDefaultAbout}
        onChangeFretboardWood={(fretboardWood) => updatePrefs({ fretboardWood })}
        onClose={handleCloseSettings}
      />
    </div>
  );
};

export default App;
