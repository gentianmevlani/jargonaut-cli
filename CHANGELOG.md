# Changelog

## 0.3.0 (2026-12-10)

- `scan` ends with a totals line, for example `16 worktrees · 16.3 GB in node_modules · 15.1 GB in linked worktrees · 6 with uncommitted work`. Paths under your home directory show as `~`. `--json` adds `totalNodeModulesBytes`, `linkedNodeModulesBytes` and `dirtyCount`.
- Tests now cover each `clean` safety gate on its own, the dry-run default, the 7-day threshold, and rescue's refusal to export untracked secret files.
- Docs: a rebase in progress is detected by `rebase-merge/` or `rebase-apply/`, not `REBASE_HEAD`. Rescue refuses the whole export when an untracked secret file is present, rather than skipping it.

## 0.2.0 (2026-12-02)

First public release.
