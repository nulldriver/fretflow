import React, { useEffect, useId, useRef, useState } from 'react';
import { FRETBOARD_WOOD_OPTIONS, QUICK_GUIDE_ITEMS, type FretboardWoodId } from '../data/presets';

export interface SettingsModalProps {
  readonly open: boolean;
  readonly fretboardWood: FretboardWoodId;
  readonly defaultAboutOpen?: boolean;
  readonly defaultFretboardOpen?: boolean;
  readonly onChangeFretboardWood: (wood: FretboardWoodId) => void;
  readonly onClose: () => void;
}

interface CollapsibleSectionProps {
  readonly title: string;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  isOpen,
  onToggle,
  children,
}) => {
  const panelId = useId();

  return (
    <section className="bg-recessed/75 dark:bg-recessed/75 overflow-hidden rounded-md border border-white/8 dark:border-white/8">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className="text-ink-primary dark:text-ink-primary flex w-full items-center justify-between px-3.5 py-2.5 text-left text-[0.9rem] font-semibold transition-colors hover:bg-white/4"
      >
        <span>{title}</span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className={`text-ink-secondary dark:text-ink-secondary h-4 w-4 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        >
          <path
            d="M5 7.5L10 12.5L15 7.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div
        id={panelId}
        hidden={!isOpen}
        className="border-t border-white/8 px-3.5 py-3 dark:border-white/8"
      >
        {children}
      </div>
    </section>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  fretboardWood,
  defaultAboutOpen = false,
  defaultFretboardOpen = true,
  onChangeFretboardWood,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [aboutOpen, setAboutOpen] = useState(defaultAboutOpen);
  const [fretboardOpen, setFretboardOpen] = useState(defaultFretboardOpen);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="app-dialog bg-surface text-ink-primary dark:bg-surface dark:text-ink-primary m-auto w-[min(30rem,calc(100%-2rem))] rounded-lg border border-white/16 p-5.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] dark:border-white/16"
    >
      <h2 id={titleId} className="m-0 mb-3.5 text-[1.15rem] font-bold">
        Settings
      </h2>

      <div className="mb-4.5 flex flex-col gap-2.5">
        <CollapsibleSection
          title="About StringHabit"
          isOpen={aboutOpen}
          onToggle={() => setAboutOpen((prev) => !prev)}
        >
          <p className="text-ink-secondary dark:text-ink-secondary m-0 mb-3 text-[0.88rem] leading-[1.5]">
            Master guitar fretboard note locations from open strings through the 12th fret.
          </p>
          <ul className="text-ink-secondary dark:text-ink-secondary m-0 list-disc space-y-2 pl-5 text-[0.85rem] leading-[1.5]">
            {QUICK_GUIDE_ITEMS.map((item) => (
              <li key={item.title}>
                <strong className="text-ink-primary dark:text-ink-primary">{item.title}:</strong>{' '}
                {item.body}
              </li>
            ))}
          </ul>
        </CollapsibleSection>

        <CollapsibleSection
          title="Fretboard"
          isOpen={fretboardOpen}
          onToggle={() => setFretboardOpen((prev) => !prev)}
        >
          <p className="text-ink-secondary dark:text-ink-secondary m-0 mb-2.5 text-[0.8rem] font-semibold">
            Fretboard Wood
          </p>
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            role="group"
            aria-label="Fretboard Wood"
          >
            {FRETBOARD_WOOD_OPTIONS.map((wood) => {
              const active = wood.id === fretboardWood;
              const isDarkDot = wood.id === 'maple';
              return (
                <button
                  key={wood.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeFretboardWood(wood.id)}
                  className={`focus-visible:ring-amber/70 flex flex-col items-start gap-1.5 rounded-sm border p-2 text-left text-[0.78rem] font-semibold transition-all focus:outline-none focus-visible:ring-2 ${
                    active
                      ? 'border-amber-bright bg-amber/12 text-ink-primary dark:border-amber-bright dark:bg-amber/12 dark:text-ink-primary shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                      : 'bg-elevated/80 text-ink-secondary hover:text-ink-primary dark:bg-elevated/80 dark:text-ink-secondary dark:hover:text-ink-primary border-white/10 hover:border-white/25 dark:border-white/10'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{ background: wood.swatch }}
                    className="relative flex h-5 w-full items-center justify-center overflow-hidden rounded-[5px] border border-white/15"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isDarkDot ? 'bg-[#1c1815]/80' : 'bg-[#f8fafc]/55'
                      }`}
                    />
                  </span>
                  <span>{wood.label}</span>
                </button>
              );
            })}
          </div>
        </CollapsibleSection>
      </div>

      <div className="text-right">
        <button
          type="button"
          onClick={onClose}
          className="btn-amber-primary inline-flex items-center rounded-[10px] px-5 py-2.5 text-[0.9rem] font-bold transition-all"
        >
          Done
        </button>
      </div>
    </dialog>
  );
};

export default SettingsModal;
