import React from 'react';
import { ACCIDENTAL_OPTIONS, NOTE_FILTER_OPTIONS } from '../data/presets';
import type { AccidentalStyle, NoteFilter } from '../engine/theory';

export interface FilterToolbarProps {
  readonly noteFilter: NoteFilter;
  readonly accidentalStyle: AccidentalStyle;
  readonly includeOpen: boolean;
  readonly peekNotes: boolean;
  readonly peekDisabled: boolean;
  readonly onChangeNoteFilter: (filter: NoteFilter) => void;
  readonly onChangeAccidental: (style: AccidentalStyle) => void;
  readonly onToggleIncludeOpen: () => void;
  readonly onTogglePeek: () => void;
}

export const FilterToolbar: React.FC<FilterToolbarProps> = ({
  noteFilter,
  accidentalStyle,
  includeOpen,
  peekNotes,
  peekDisabled,
  onChangeNoteFilter,
  onChangeAccidental,
  onToggleIncludeOpen,
  onTogglePeek,
}) => {
  return (
    <section
      className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-md border border-white/8 bg-surface px-4 py-2.5 dark:border-white/8 dark:bg-surface"
      aria-label="Note Filters"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-[0.73rem] font-semibold tracking-[0.02em] text-ink-muted dark:text-ink-muted">
          Notes
        </span>

        <div
          className="inline-flex gap-0.5 rounded-sm border border-white/8 bg-recessed p-[3px] dark:border-white/8 dark:bg-recessed"
          role="group"
          aria-label="Note Set"
        >
          {NOTE_FILTER_OPTIONS.map((opt) => {
            const active = noteFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeNoteFilter(opt.value)}
                className={`whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[0.78rem] font-semibold transition-all ${
                  active
                    ? 'bg-elevated text-ink-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:bg-elevated dark:text-ink-primary'
                    : 'bg-transparent text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div
          className="inline-flex gap-0.5 rounded-sm border border-white/8 bg-recessed p-[3px] dark:border-white/8 dark:bg-recessed"
          role="group"
          aria-label="Accidental Style"
        >
          {ACCIDENTAL_OPTIONS.map((opt) => {
            const active = accidentalStyle === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeAccidental(opt.value)}
                className={`whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[0.78rem] font-semibold transition-all ${
                  active
                    ? 'bg-elevated text-ink-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:bg-elevated dark:text-ink-primary'
                    : 'bg-transparent text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-pressed={includeOpen}
          onClick={onToggleIncludeOpen}
          className={`rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
            includeOpen
              ? 'border-cyan/50 bg-cyan/13 text-ink-primary dark:border-cyan/50 dark:bg-cyan/13 dark:text-ink-primary'
              : 'border-white/8 bg-elevated text-ink-secondary hover:border-white/16 hover:text-ink-primary dark:border-white/8 dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary'
          }`}
        >
          Open (0)
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          aria-pressed={peekNotes && !peekDisabled}
          disabled={peekDisabled}
          onClick={onTogglePeek}
          title={peekDisabled ? 'Peek Notes is disabled during Test Mode' : 'Show all filtered notes on the neck'}
          className={`inline-flex items-center gap-1.5 rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
            peekNotes && !peekDisabled
              ? 'border-cyan/50 bg-cyan/13 text-ink-primary dark:border-cyan/50 dark:bg-cyan/13 dark:text-ink-primary'
              : 'border-white/8 bg-elevated text-ink-secondary hover:border-white/16 hover:text-ink-primary dark:border-white/8 dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary'
          }`}
        >
          <svg viewBox="0 0 20 20" fill="none" className="h-[15px] w-[15px] shrink-0" aria-hidden="true">
            <path
              d="M2.2 10C3.8 6.3 6.7 4.5 10 4.5C13.3 4.5 16.2 6.3 17.8 10C16.2 13.7 13.3 15.5 10 15.5C6.7 15.5 3.8 13.7 2.2 10Z"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <circle cx="10" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          <span>{peekNotes && !peekDisabled ? 'Peeking Notes' : 'Peek Notes'}</span>
        </button>
      </div>
    </section>
  );
};

export default FilterToolbar;
