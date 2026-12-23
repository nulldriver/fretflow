# Contributing to StringHabit

Thanks for your interest in contributing to StringHabit! This guide covers local setup, code quality checks, commit conventions, and the pull request workflow.

## Prerequisites

- **Node.js 22.22.2+** (`24.15+` or `26+` also supported; see [`.nvmrc`](.nvmrc))
- **npm** (bundled with Node.js)

If you use `nvm`, run `nvm use` in the repository root to switch to the right version automatically.

## Local Development

```bash
npm install
npm run dev
```

Before opening a pull request, run the same checks enforced by CI:

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

You can auto-format modified files with:

```bash
npm run format
```

## Branching & Pull Requests

1. Create a feature or fix branch from `main` (for example, `feat/chord-trainer` or `fix/tuner-octave-jump`).
2. Keep pull requests focused and scoped to a single change.
3. Include screenshots or a short screen recording for any UI changes.
4. Ensure all CI checks (`verify`) pass and address review feedback.
5. Pull requests are merged into `main` using **Squash and merge**, so make sure your PR title follows Conventional Commits.

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional scope>): <short description>
```

Common types:

- `feat` — New user-facing behavior
- `fix` — Bug fix
- `docs` — Documentation changes only
- `style` — Formatting or style-only changes
- `refactor` — Internal code changes that neither fix a bug nor add a feature
- `test` — Adding or updating tests
- `ci` — CI/CD workflow changes
- `chore` — Tooling, config, or maintenance tasks

Examples:

- `feat(practice): allow selecting multiple strings`
- `fix(learn): disable flash when no strings are selected`

## Changelog

StringHabit maintains [`CHANGELOG.md`](CHANGELOG.md) following [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- Record **user-facing** changes under `## [Unreleased]` using the standard categories: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, and `Security`.
- Keep entries concise and user-focused, and update them in the same pull request as the change.
- Skip `CHANGELOG.md` updates for purely internal chores that have no user-visible impact (such as comment edits, CI tweaks, or internal refactors).

## Deployments & Branch Previews

StringHabit is hosted on GitHub Pages via [`.github/workflows/pages.yml`](.github/workflows/pages.yml) and [`.github/workflows/release.yml`](.github/workflows/release.yml):

- **Production (`/`)** updates only when a stable (non-prerelease) `v*.*.*` GitHub Release is published.
- **Branch previews (`/branches/<slug>/`)** are built and deployed automatically on every push to a branch (including `main`), with branch names lowercased and sanitized into URL-safe slugs (for example, `feat/chord-trainer` → `/branches/feat-chord-trainer/`). The live preview link is posted in the workflow run summary.
- **Automatic cleanup:** Deleting a branch automatically removes its `/branches/<slug>/` preview from GitHub Pages.
- **Manual deploys:** Maintainers can trigger **Actions → Deploy to GitHub Pages → Run workflow** to manually deploy a stable `v*.*.*` tag as `release` (`/`) or an existing branch as `preview` (`/branches/<slug>/`).

## Reporting Issues & Suggesting Features

Use the issue templates under `.github/ISSUE_TEMPLATE/` for bug reports and feature requests so maintainers have the context needed to reproduce or evaluate them.

## License

By contributing to StringHabit, you agree that your contributions will be licensed under the [Apache License 2.0](LICENSE).
