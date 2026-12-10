# CLI Reference (`jargonaut`)

Binary: `jargonaut`.

## Worktree Rescue & Storage Care

| Command | Description |
|---|---|
| `jargonaut scan [dir] [--target <ref>] [--json]` | Discovers Git worktrees under `[dir]`, counts staged/unstaged/untracked changes, checks ancestry against `--target`, measures inactivity days, and calculates `node_modules` size. Ends with a totals line; `--json` adds `totalNodeModulesBytes`, `linkedNodeModulesBytes` and `dirtyCount` |
| `jargonaut rescue <worktree> --out <dir> [--include-secrets] [--json]` | Exports a `jargonaut.rescue/v1` JSON checkpoint containing `head`, binary `stagedPatchBase64`, binary `unstagedPatchBase64`, and base64 `untracked[]` files (up to 256 files / 12 MiB) |
| `jargonaut restore <capsule.json> --into <worktree> [--force] [--json]` | Verifies the capsule SHA-256 digest and base `HEAD` (override with `--force`), applies staged + unstaged binary patches, and writes untracked files without overwriting existing files |
| `jargonaut clean [dir] [--min-age-days 7] [--verify-offline] [--yes] [--json]` | Previews (or removes with `--yes`) `node_modules` from clean, inactive linked Git worktrees that have an intact lockfile |

## Worktree Orchestration

| Command | Description |
|---|---|
| `jargonaut import [folder\|git-url\|owner/repo] [--json]` | Registers a repository baseline (proving working tree unchanged before/after) |
| `jargonaut agents [--refresh] [--json]` | Probes installed agent runtimes (Claude Code, Codex, Gemini CLI ACP) and vendor auth status |
| `jargonaut context [project] "<objective>" [--json]` | Builds an incremental context pack (App/Pages routes, Prisma/Drizzle models, symbol graph, tests) |
| `jargonaut run [project] "<objective>" [--agent <id>] [--model <m>] [--check "<cmd>"]... [--page /path[=text]]... [--max-usd <n>] [--json]` | Executes an agent inside an isolated `jargonaut/<task>` worktree, runs baseline-vs-after checks, and writes a sealed receipt |
| `jargonaut receipt <project> <task> [--json]` | Displays task verdict, lifecycle outcome, and cryptographic receipt verification |
| `jargonaut accept <project> <task> [--json]` | Merges a completed task worktree into the owner checkout if `git merge-tree` and uncommitted-file checks pass |
| `jargonaut reject <project> <task> [reason] [--json]` | Removes the task worktree and records rejection in the receipt chain |
| `jargonaut push <project> <task> [remote] [branch] [--json]` | Pushes an explicitly accepted task commit to a remote |

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `JARGONAUT_DIR` | `~/.jargonaut/hub` | Storage root for baselines, task worktrees, Volition journals, and sealed receipts |
