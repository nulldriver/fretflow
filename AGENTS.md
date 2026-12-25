## Branch naming

Name branches from `main` using `<type>/<short-kebab-description>` matching the scope of the change (for example, `feat/chord-trainer`, `fix/tuner-octave-jump`, or `chore/update-deps`).

- Branch names are sanitized into GitHub Pages preview URL slugs (`/branches/<slug>/`).
- If working in an auto-named worktree branch that does not match the change, rename it with `git branch -m <type>/<short-kebab-description>` before pushing and opening a pull request.

## Commit messages

When creating a Git commit, follow Conventional Commits:
`<type>(<optional scope>): <short description>`.

Use `feat` for new behavior and `fix` for bug fixes.
Examples:

- `feat(practice): allow selecting multiple strings`
- `fix(learn): disable flash when no strings are selected`

## Changelog

Maintain `CHANGELOG.md` following [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- Record user-facing changes under `## [Unreleased]` using the standard categories: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, and `Security`.
- Keep entries concise, user-focused, and updated in the same commit or PR as the change.
- Skip `CHANGELOG.md` updates for purely internal chores that have no user-visible impact (e.g., comment edits or internal refactors).
- When cutting a release, move the `[Unreleased]` entries under a new `## [X.Y.Z] - YYYY-MM-DD` heading and update the comparison links at the bottom of the file.
