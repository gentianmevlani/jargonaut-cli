# Worktree Care (`scan` / `rescue` / `restore` / `clean`)

## Why Worktree Care Exists

Tools like Claude Code (`.claude/worktrees/*`) and Codex create full Git worktrees per session. Each worktree installs its own `node_modules` tree (often 400 MB–2 GB) and frequently leaves behind uncommitted experiments.

## Atomic Rescue Capsules (`jargonaut.rescue/v1`)

`jargonaut rescue <worktree> --out <dir>` performs a double-checked snapshot:

1. Snapshots `git status --porcelain=v1 -z --untracked-files=all` before capture.
2. Captures `git diff --cached --binary` (staged changes) and `git diff --binary` (unstaged changes).
3. Enumerates non-ignored untracked regular files (`<= 256` files, `<= 12 MiB` total, skipping `node_modules` and refusing the whole rescue if any secret-matching filename like `.env` or `*.pem` is untracked and not gitignored, unless `--include-secrets` is explicitly passed).
4. Re-checks `git status` after capture—aborting if any file changed mid-export.
5. Seals the payload with `digestSha256` and writes `rescue-<name>-<head>-<timestamp>.json` (`0600` permissions) outside the rescued worktree.

### Manual Recovery Without `jargonaut`

Because capsules use standard Git binary patches + base64, you can always recover manually even without the CLI:
1. Check out the recorded `head` commit in a clean worktree.
2. Base64-decode `stagedPatchBase64` into `git apply --index --binary -`.
3. Base64-decode `unstagedPatchBase64` into `git apply --binary -`.
4. Base64-decode each `untracked[]` entry to its relative path.

## Six Safety Gates on `jargonaut clean`

`jargonaut clean` removes `node_modules` from a candidate directory **only** when all six gates pass:

1. **Linked Worktree Only**: Primary repository checkouts (`isPrimary: true`) are unconditionally skipped.
2. **Zero Dirty State**: `stagedCount === 0 && unstagedCount === 0 && untrackedCount === 0`.
3. **No Git Operation In Progress**: No `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `BISECT_LOG`, `rebase-merge/` or `rebase-apply/` in the worktree's git directory.
4. **Inactivity Threshold**: `inactiveDays >= --min-age-days` (default `7` days across directory, `node_modules`, Git index, and HEAD reflog).
5. **Lockfile Present**: `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, or `bun.lock*` exists.
6. **Optional Offline Reinstall Proof (`--verify-offline`)**: Stages `package.json` + lockfile in a temporary directory and runs `npm ci --offline --ignore-scripts` or `pnpm install --offline --frozen-lockfile --ignore-scripts` to prove the local package cache can reconstruct dependencies offline.
