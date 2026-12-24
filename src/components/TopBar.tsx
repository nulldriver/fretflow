import React from 'react';
import { APP_TABS, type AppView } from '../data/presets';

export interface TopBarProps {
  readonly activeView: AppView;
  readonly soundEnabled: boolean;
  readonly practiceRunning?: boolean;
  readonly metronomeRunning: boolean;
  readonly tunerListening: boolean;
  readonly onSelectView: (view: AppView) => void;
  readonly onToggleSound: () => void;
  readonly onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  soundEnabled,
  practiceRunning = false,
  metronomeRunning,
  tunerListening,
  onSelectView,
  onToggleSound,
  onOpenSettings,
}) => {
  const currentTab = APP_TABS.find((t) => t.id === activeView) ?? APP_TABS[0];

  return (
    <header className="bg-surface/85 dark:bg-surface/85 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/8 px-4.5 py-3 backdrop-blur-md dark:border-white/8">
      <button
        type="button"
        onClick={() => onSelectView('learn')}
        className="focus-visible:ring-amber/60 flex items-center gap-3 rounded-sm text-left transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2"
        title="Return to Learn mode"
      >
        <div
          className="border-amber/35 from-amber/20 to-cyan/12 text-amber-bright dark:border-amber/35 dark:text-amber-bright grid h-9 w-9 place-items-center rounded-[10px] border bg-gradient-to-br p-1.5"
          aria-hidden="true"
        >
          <svg viewBox="0 0 28 28" fill="none" className="h-full w-full">
            <rect
              x="2"
              y="5"
              width="24"
              height="18"
              rx="4"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <line x1="8" y1="5" x2="8" y2="23" stroke="currentColor" strokeWidth="2.2" />
            <line
              x1="14"
              y1="5"
              x2="14"
              y2="23"
              stroke="currentColor"
              strokeWidth="1.2"
              opacity="0.65"
            />
            <line
              x1="20"
              y1="5"
              x2="20"
              y2="23"
              stroke="currentColor"
              strokeWidth="1.2"
              opacity="0.65"
            />
            <line
              x1="2"
              y1="10"
              x2="26"
              y2="10"
              stroke="currentColor"
              strokeWidth="1.1"
              opacity="0.5"
            />
            <line
              x1="2"
              y1="14"
              x2="26"
              y2="14"
              stroke="currentColor"
              strokeWidth="1.3"
              opacity="0.7"
            />
            <line
              x1="2"
              y1="18"
              x2="26"
              y2="18"
              stroke="currentColor"
              strokeWidth="1.6"
              opacity="0.9"
            />
            <circle cx="17" cy="18" r="2.7" className="fill-amber" />
          </svg>
        </div>
        <div className="flex items-center gap-2">
          <h1 className="text-ink-primary dark:text-ink-primary m-0 text-[1.1rem] font-bold tracking-[-0.02em]">
            StringHabit
          </h1>
          <span className="text-ink-secondary dark:text-ink-secondary rounded-full border border-white/8 bg-white/5 px-2 py-0.5 text-[0.72rem] font-semibold dark:border-white/8 dark:bg-white/5">
            {currentTab.brandTag}
          </span>
        </div>
      </button>

      <nav
        className="bg-recessed dark:bg-recessed inline-flex gap-1 rounded-[11px] border border-white/8 p-1 dark:border-white/8"
        role="tablist"
        aria-label="Primary Modes"
      >
        {APP_TABS.map((tab) => {
          const isActive = activeView === tab.id;
          const isLiveDot =
            (tab.id === 'practice' && practiceRunning) ||
            (tab.id === 'metronome' && metronomeRunning && !practiceRunning) ||
            (tab.id === 'tuner' && tunerListening);

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectView(tab.id)}
              className={`inline-flex items-center gap-2 rounded-sm px-4.5 py-1.75 text-[0.88rem] font-semibold transition-all ${
                isActive
                  ? 'bg-elevated text-ink-primary dark:bg-elevated dark:text-ink-primary shadow-[0_2px_8px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.07)]'
                  : 'text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary bg-transparent'
              }`}
            >
              <span
                className={`h-[7px] w-[7px] rounded-full ${tab.dotClass} ${
                  isActive || isLiveDot ? 'opacity-100' : 'opacity-45'
                } ${isLiveDot && !isActive ? 'dot-pulse' : ''}`}
              />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={soundEnabled}
          onClick={onToggleSound}
          title={soundEnabled ? 'Sound On' : 'Muted'}
          aria-label={soundEnabled ? 'Sound On' : 'Muted'}
          className={`inline-flex items-center justify-center rounded-sm border px-2.5 py-[8px] transition-all ${
            soundEnabled
              ? 'border-amber/45 bg-amber/12 text-amber-bright dark:border-amber/45 dark:bg-amber/12 dark:text-amber-bright'
              : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary border-white/8 hover:border-white/16 dark:border-white/8'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-[16px] w-[16px] shrink-0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {soundEnabled ? (
              <>
                <path d="M11 5L6 9H2v6h4l5 4V5Z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </>
            ) : (
              <>
                <path d="M14 5L9 9H5v6h4l5 4V5Z" />
                <line x1="3" y1="3" x2="21" y2="21" />
              </>
            )}
          </svg>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Open Settings"
          className="bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary inline-flex items-center justify-center rounded-sm border border-white/8 px-2.5 py-[8px] transition-all hover:border-white/16 dark:border-white/8"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-[16px] w-[16px] shrink-0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
        </button>
      </div>
    </header>
  );
};

export default TopBar;
