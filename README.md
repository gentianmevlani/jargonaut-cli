# Jargonaut CLI (`jargonaut`)

**Claude Code and Codex worktrees quietly fill your disk.** `jargonaut` finds every worktree, saves any uncommitted work, and reclaims `node_modules` only where a lockfile can rebuild it.

[![npm](https://img.shields.io/npm/v/jargonaut.svg)](https://www.npmjs.com/package/jargonaut) [![downloads](https://img.shields.io/npm/dw/jargonaut.svg)](https://www.npmjs.com/package/jargonaut)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](./package.json)

```sh
npx jargonaut scan .
```

![jargonaut scan lists every Claude Code worktree with its node_modules size; clean previews which ones are safe to reclaim and skips the one with uncommitted work.](docs/assets/scan-clean.gif)

Running Claude Code, Codex, and Gemini CLI across parallel Git worktrees creates two operational problems:
1. **Unverified merges**: Agent worktrees drift from your baseline checks or conflict with uncommitted edits in your primary checkout.
2. **Worktree sprawl**: Abandoned `.claude/worktrees` and Codex folders each carry their own `node_modules`. On one active repo we measured 15 worktrees holding 16.2 GB. Some of them also hold uncommitted work you hesitate to delete.

`jargonaut` handles both from a single zero-dependency Node.js CLI.

---

## 1. Worktree Rescue & Storage Care

```sh
# Inventory primary & linked Git worktrees (dirty worktrees listed first, then by node_modules footprint)
jargonaut scan .

# Export an atomic SHA-256 checkpoint of staged + unstaged binary patches + untracked files
jargonaut rescue .claude/worktrees/session-42 --out ~/jargonaut-rescues

# Replay a rescue capsule into a clean worktree at the recorded HEAD
jargonaut restore ~/jargonaut-rescues/rescue-*.json --into /path/to/worktree

# Preview stale worktree node_modules cleanup (dry-run by default)
jargonaut clean . --min-age-days 7

# Execute cleanup (add --verify-offline to require offline npm ci / pnpm install parity before removal)
jargonaut clean . --min-age-days 7 --verify-offline --yes
```

**Safety guarantees on `jargonaut clean`:**
- Primary checkouts are **never** cleaned—only linked Git worktrees.
- Worktrees with any staged, unstaged, or untracked files—or an active rebase/merge/cherry-pick—are skipped (`run jargonaut rescue first`).
- Requires a reproducible lockfile (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, or `bun.lock*`) and optional `--verify-offline` scratch reinstall verification.

---

## 2. Governed Multi-Agent Worktree Orchestration

Run Claude Code, Codex, or ACP agents (Gemini CLI `--acp`, Kimi `acp`) inside isolated Git worktrees backed by incremental codebase intelligence, Volition governance, baseline-vs-after regression comparison, and hash-chained execution receipts:

```sh
# Check which local coding agents are installed and authenticated
jargonaut agents

# Generate a route / Prisma & Drizzle schema / symbol impact context pack for an objective
jargonaut context "add idempotency keys to POST /api/orders"

# Run a governed task in an isolated worktree and verify acceptance criteria against baseline
jargonaut run "add an About page" --check "npm test" --page /about=About

# Verify receipt integrity and merge cleanly (refuses on git merge-tree conflicts or dirty owner overlap)
jargonaut receipt <project> <task>
jargonaut accept <project> <task>
```

Hub state lives in `$JARGONAUT_DIR` (`~/.jargonaut/hub` by default), never inside your repository.

---

## Documentation

- [CLI Reference](./docs/CLI.md) — full command, flag, and JSON output guide
- [Worktree Care (`scan` / `rescue` / `restore` / `clean`)](./docs/WORKTREE-CARE.md) — capsule format, secret exclusions, and cleanup safety invariants
- [Governance & Execution Receipts](./docs/GOVERNANCE-AND-RECEIPTS.md) — mediated vs sandboxed agent runtimes, test protection, and receipt verification
- [Security Policy](./SECURITY.md) — environment isolation, credential handling, and limits

## License

[Apache-2.0](./LICENSE)
