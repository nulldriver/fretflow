import React from 'react';

const REPO_URL = 'https://github.com/nulldriver/stringhabit';

export interface AppFooterProps {
  readonly version?: string;
  readonly branch?: string;
  readonly commit?: string;
}

function normalizeVersion(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) return 'v0.0.0';
  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`;
}

export const AppFooter: React.FC<AppFooterProps> = ({
  version = import.meta.env.VITE_APP_VERSION,
  branch = import.meta.env.VITE_APP_BRANCH,
  commit = import.meta.env.VITE_APP_COMMIT,
}) => {
  const displayVersion = normalizeVersion(version);
  const trimmedBranch = branch?.trim() || '';
  const trimmedCommit = commit?.trim() || '';
  const isPreview = Boolean(trimmedBranch);

  return (
    <footer className="text-ink-muted dark:text-ink-muted mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 border-t border-white/6 pt-3 font-mono text-[0.75rem] dark:border-white/6">
      <a
        href={`${REPO_URL}/releases/tag/${encodeURIComponent(displayVersion)}`}
        target="_blank"
        rel="noreferrer"
        className="hover:text-ink-secondary dark:hover:text-ink-secondary transition-colors"
      >
        StringHabit {displayVersion}
      </a>

      {isPreview && (
        <>
          <span aria-hidden="true" className="opacity-45">
            ·
          </span>
          <span className="border-amber/30 bg-amber/10 text-amber-bright dark:border-amber/30 dark:bg-amber/10 dark:text-amber-bright inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold">
            <span>preview</span>
            <span className="text-ink-secondary dark:text-ink-secondary font-normal">
              {trimmedBranch}
              {trimmedCommit ? (
                <>
                  {' @ '}
                  <a
                    href={`${REPO_URL}/commit/${encodeURIComponent(trimmedCommit)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-ink-primary dark:hover:text-ink-primary underline decoration-white/25 underline-offset-2 transition-colors"
                  >
                    {trimmedCommit}
                  </a>
                </>
              ) : null}
            </span>
          </span>
        </>
      )}
    </footer>
  );
};

export default AppFooter;
