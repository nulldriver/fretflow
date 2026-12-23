import React, { useEffect, useRef } from 'react';
import { QUICK_GUIDE_ITEMS } from '../data/presets';

export interface QuickGuideModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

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
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="app-dialog bg-surface text-ink-primary dark:bg-surface dark:text-ink-primary m-auto w-[min(28rem,calc(100%-2rem))] rounded-lg border border-white/16 p-5.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] dark:border-white/16"
    >
      <h2 className="m-0 mb-2 text-[1.15rem] font-bold">StringHabit Quick Guide</h2>
      <p className="text-ink-secondary dark:text-ink-secondary m-0 mb-3.5 text-[0.9rem] leading-[1.5]">
        Master guitar fretboard note locations from open strings through the 12th fret.
      </p>
      <ul className="text-ink-secondary dark:text-ink-secondary m-0 mb-4.5 list-disc space-y-2 pl-5 text-[0.88rem] leading-[1.55]">
        {QUICK_GUIDE_ITEMS.map((item) => (
          <li key={item.title}>
            <strong className="text-ink-primary dark:text-ink-primary">{item.title}:</strong>{' '}
            {item.body}
          </li>
        ))}
      </ul>
      <div className="text-right">
        <button
          type="button"
          onClick={onClose}
          className="btn-amber-primary inline-flex items-center rounded-[10px] px-5 py-2.5 text-[0.9rem] font-bold transition-all"
        >
          Got it
        </button>
      </div>
    </dialog>
  );
};

export default QuickGuideModal;
