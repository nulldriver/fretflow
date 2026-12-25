import React, { useMemo } from 'react';
import { DEFAULT_FRETBOARD_WOOD, type FretboardWoodId } from '../data/presets';
import {
  getSequencePatternShortLabel,
  type PatternNote,
  type PatternPosition,
  type RoutineSegment,
} from '../engine/patterns';
import {
  STRINGS,
  formatNote,
  getNoteAt,
  ordinal,
  type AccidentalStyle,
  type FretNote,
} from '../engine/theory';
import type { RoutinePhase } from '../hooks/usePracticeRoutine';

export interface RoutineFretboardProps {
  readonly segment: RoutineSegment | null;
  readonly phase: RoutinePhase;
  readonly activeNote: PatternNote | null;
  readonly inspectedNote: FretNote | null;
  readonly accidentalStyle: AccidentalStyle;
  readonly fretboardWood?: FretboardWoodId;
  readonly peekNotes: boolean;
  readonly pluckedStringNumber: number | null;
  readonly pluckSeq: number;
  readonly onTogglePeek: () => void;
  readonly onFretClick: (note: FretNote) => void;
}

const SINGLE_INLAY_FRETS = new Set([3, 5, 7, 9, 15, 17]);
const DOUBLE_INLAY_FRETS = new Set([12]);

function buildGridTemplate(maxFret: number): string {
  const weights: string[] = [];
  for (let fret = 1; fret <= maxFret; fret++) {
    weights.push(`${Math.max(0.72, 1.24 - (fret - 1) * 0.032).toFixed(3)}fr`);
  }
  return `76px 10px ${weights.join(' ')}`;
}

export const RoutineFretboard: React.FC<RoutineFretboardProps> = ({
  segment,
  phase,
  activeNote,
  inspectedNote,
  accidentalStyle,
  fretboardWood = DEFAULT_FRETBOARD_WOOD,
  peekNotes,
  pluckedStringNumber,
  pluckSeq,
  onTogglePeek,
  onFretClick,
}) => {
  const maxFret = segment && segment.maxFret > 15 ? 17 : 15;
  const fretNumbers = useMemo(() => Array.from({ length: maxFret }, (_, i) => i + 1), [maxFret]);
  const gridTemplateColumns = useMemo(() => buildGridTemplate(maxFret), [maxFret]);

  const isRunning = phase === 'playing' || phase === 'count-in';

  const positionMap = useMemo(() => {
    const map = new Map<string, PatternPosition>();
    if (!segment) return map;
    for (const pos of segment.patternPositions) {
      map.set(`${pos.stringNumber}:${pos.fret}`, pos);
    }
    return map;
  }, [segment]);

  const activeStringsSet = useMemo(() => {
    const set = new Set<number>();
    if (!segment) return set;
    for (const pos of segment.patternPositions) {
      set.add(pos.stringNumber);
    }
    return set;
  }, [segment]);

  const startingNote = segment?.sequence[0] ?? null;
  const startingKey = startingNote ? `${startingNote.stringNumber}:${startingNote.fret}` : null;
  const activeKey =
    phase === 'playing' && activeNote ? `${activeNote.stringNumber}:${activeNote.fret}` : null;
  const inspectedKey =
    !isRunning && inspectedNote ? `${inspectedNote.stringNumber}:${inspectedNote.fret}` : null;

  const badgeLabel = useMemo(() => {
    if (!segment) return 'No pattern selected';
    if (segment.keyCount > 1) {
      return `${segment.stepTitle} · ${segment.keyLabel} (${segment.keyIndex + 1}/${segment.keyCount})`;
    }
    return segment.keyLabel;
  }, [segment]);

  const fretSpanLabel = segment
    ? segment.minFret === segment.maxFret
      ? `Fret ${segment.minFret}`
      : `Frets ${segment.minFret}–${segment.maxFret}`
    : null;

  const renderCell = (stringNumber: number, fret: number, isOpen: boolean) => {
    const note = getNoteAt(stringNumber, fret);
    if (!note) return null;

    const key = `${stringNumber}:${fret}`;
    const pos = positionMap.get(key);
    const isActiveMatch = activeKey === key && activeNote !== null;
    const isInspectedMatch = inspectedKey === key && inspectedNote !== null;
    const isStartReady = (phase === 'count-in' || phase === 'idle') && startingKey === key;
    const clickable = !isRunning;

    let puckClasses: string[] = ['note-puck'];
    let puckText = '';
    let showGuideDot = false;

    if (isActiveMatch && activeNote) {
      puckClasses = [
        'note-puck',
        'visible',
        'routine-active',
        activeNote.isRoot && 'routine-root',
      ].filter(Boolean) as string[];
      puckText = activeNote.label;
    } else if (isInspectedMatch && inspectedNote) {
      puckClasses = ['note-puck', 'visible', 'flash'];
      puckText = formatNote(inspectedNote, accidentalStyle);
    } else if (pos) {
      if (peekNotes) {
        puckClasses = [
          'note-puck',
          'visible',
          'peek',
          pos.isRoot && 'routine-root',
          isStartReady && 'routine-ready',
        ].filter(Boolean) as string[];
        puckText = pos.label;
      } else if (isStartReady) {
        puckClasses = ['note-puck', 'visible', 'routine-ready'];
        puckText = phase === 'count-in' ? '•' : '';
      } else {
        showGuideDot = true;
      }
    }

    const cellClassName = ['fret-cell', isOpen && 'open-fret-target', clickable && 'clickable']
      .filter(Boolean)
      .join(' ');
    const guideDotClassName = ['routine-guide-dot', pos?.isRoot && 'root']
      .filter(Boolean)
      .join(' ');

    return (
      <div
        key={`${stringNumber}-${fret}`}
        className={cellClassName}
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={`${ordinal(stringNumber)} string, ${fret === 0 ? 'open' : `fret ${fret}`}`}
        onClick={() => {
          if (clickable) onFretClick(note);
        }}
        onKeyDown={(e) => {
          if (clickable && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onFretClick(note);
          }
        }}
      >
        {showGuideDot && <span className={guideDotClassName} aria-hidden="true" />}
        <div className={puckClasses.join(' ')}>{puckText}</div>
      </div>
    );
  };

  return (
    <section
      className="bg-surface dark:bg-surface flex flex-col gap-3.5 rounded-lg border border-white/8 px-5 pt-4.5 pb-5 shadow-[0_12px_36px_rgba(0,0,0,0.28)] dark:border-white/8"
      aria-label="Practice Routine Fretboard"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="border-emerald/40 bg-emerald/14 text-emerald dark:border-emerald/40 dark:bg-emerald/14 dark:text-emerald inline-flex items-center gap-1.5 rounded-full border px-[11px] py-1 text-[0.78rem] font-semibold">
            {badgeLabel}
          </span>
          {fretSpanLabel && (
            <span className="border-amber/36 bg-amber/12 text-amber-bright dark:border-amber/36 dark:bg-amber/12 dark:text-amber-bright inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[0.73rem] font-semibold">
              {fretSpanLabel}
            </span>
          )}
          {segment?.playbackOrder === 'sequenced' && (
            <span className="border-cyan/40 bg-cyan/14 text-cyan inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[0.73rem] font-semibold">
              Sequenced · {getSequencePatternShortLabel(segment.sequencePattern)}
            </span>
          )}
          {segment?.notes && (
            <span className="text-ink-secondary dark:text-ink-secondary text-[0.8rem]">
              {segment.notes}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-pressed={peekNotes}
          onClick={onTogglePeek}
          title="Show note names for all positions in the current pattern"
          className={`inline-flex items-center gap-1.5 rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
            peekNotes
              ? 'border-cyan/50 bg-cyan/13 text-ink-primary dark:border-cyan/50 dark:bg-cyan/13 dark:text-ink-primary'
              : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary border-white/8 hover:border-white/16 dark:border-white/8'
          }`}
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-[15px] w-[15px] shrink-0"
            aria-hidden="true"
          >
            <path
              d="M2.2 10C3.8 6.3 6.7 4.5 10 4.5C13.3 4.5 16.2 6.3 17.8 10C16.2 13.7 13.3 15.5 10 15.5C6.7 15.5 3.8 13.7 2.2 10Z"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <circle cx="10" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          <span>{peekNotes ? 'Peeking Notes' : 'Peek Notes'}</span>
        </button>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="flex min-w-[780px] flex-col gap-2 select-none">
          {/* Fret Numbers Header */}
          <div
            className="text-ink-muted dark:text-ink-muted grid items-center font-mono text-[0.75rem]"
            style={{ gridTemplateColumns }}
          >
            <div className="flex items-center justify-end pr-4 pl-2">
              <span aria-hidden="true" className="text-[0.74rem]">
                0
              </span>
            </div>
            <div />
            {fretNumbers.map((fret) => (
              <div
                key={fret}
                className={`text-center ${
                  fret === 12
                    ? 'text-amber-bright dark:text-amber-bright font-bold'
                    : SINGLE_INLAY_FRETS.has(fret)
                      ? 'text-ink-secondary dark:text-ink-secondary font-bold'
                      : 'font-medium'
                }`}
              >
                {fret}
              </div>
            ))}
          </div>

          {/* Guitar Neck */}
          <div className="fretboard-wood" data-wood={fretboardWood}>
            <div
              className="pointer-events-none absolute inset-0 grid"
              style={{ gridTemplateColumns }}
              aria-hidden="true"
            >
              <div className="open-zone-bg" />
              <div className="nut-bar" />
              {fretNumbers.map((fret) => (
                <div key={fret} className="fret-space-bg">
                  {SINGLE_INLAY_FRETS.has(fret) && <span className="inlay-dot single" />}
                  {DOUBLE_INLAY_FRETS.has(fret) && (
                    <>
                      <span className="inlay-dot double-top" />
                      <span className="inlay-dot double-bottom" />
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="relative z-[2] flex flex-col">
              {STRINGS.map((str) => {
                const isFocused =
                  phase === 'playing' && activeNote
                    ? activeNote.stringNumber === str.number
                    : activeStringsSet.has(str.number);
                const isPlucked = pluckedStringNumber === str.number && pluckSeq > 0;
                const rowClassName = [
                  'string-row',
                  isFocused ? 'focused' : 'dimmed',
                  isPlucked && 'plucked',
                ]
                  .filter(Boolean)
                  .join(' ');
                const wireClassName = ['string-wire', str.wound && 'wound']
                  .filter(Boolean)
                  .join(' ');

                return (
                  <div
                    key={str.id}
                    className={`${rowClassName} grid`}
                    style={{ gridTemplateColumns }}
                  >
                    <div
                      key={isPlucked ? `${str.id}-wire-${pluckSeq}` : `${str.id}-wire`}
                      className={wireClassName}
                      style={{ '--string-thickness': `${str.thickness}px` } as React.CSSProperties}
                    />

                    <div className="relative z-[3] flex h-full items-center justify-between pr-1.5 pl-2.5">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] border font-mono text-[0.72rem] font-bold ${
                          isFocused
                            ? 'border-emerald/55 bg-emerald/16 text-emerald'
                            : 'bg-elevated text-ink-muted border-white/10'
                        }`}
                      >
                        {str.shortName}
                      </span>
                      {renderCell(str.number, 0, true)}
                    </div>

                    <div />

                    {fretNumbers.map((fret) => renderCell(str.number, fret, false))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="text-ink-muted dark:text-ink-muted flex flex-wrap items-center justify-between gap-2 text-[0.74rem]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="bg-amber inline-block h-2.5 w-2.5 rounded-full shadow-[0_0_6px_rgba(245,158,11,0.5)]" />
            Root note
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="bg-emerald inline-block h-2.5 w-2.5 rounded-full shadow-[0_0_6px_rgba(16,185,129,0.5)]" />
            Active beat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="border-cyan bg-cyan/25 inline-block h-2.5 w-2.5 rounded-full border" />
            Start position
          </span>
        </div>
        <span>
          {isRunning
            ? 'Notes highlight in beat with the metronome.'
            : 'Click any fret to hear its pitch, or toggle Peek Notes to see all note names.'}
        </span>
      </div>
    </section>
  );
};

export default RoutineFretboard;
