import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const PKG_ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const CLI = path.join(PKG_ROOT, 'dist', 'jargonaut.mjs');

const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Jargonaut Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Jargonaut Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

function git(cwd, args) {
  return execFileSync('git', args, { cwd, env: GIT_ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

test('jargonaut --version, --help, import, context, scan, rescue, restore, and clean work end-to-end', () => {
  const hubDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-hub-'));
  const env = { ...GIT_ENV, JARGONAUT_DIR: hubDir };

  assert.equal(execFileSync(process.execPath, [CLI, '--version'], { env, encoding: 'utf8' }).trim(), '0.3.0');
  const help = execFileSync(process.execPath, [CLI, '--help'], { env, encoding: 'utf8' });
  assert.match(help, /jargonaut scan/);
  assert.match(help, /jargonaut rescue/);
  assert.match(help, /jargonaut clean/);

  // Create primary repo with package-lock.json + initial commit
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-repo-'));
  const repo = path.join(base, 'app');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  git(repo, ['init', '-b', 'main']);
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0' }, null, 2));
  fs.writeFileSync(path.join(repo, 'package-lock.json'), JSON.stringify({ name: 'demo', lockfileVersion: 3, packages: {} }, null, 2));
  fs.writeFileSync(path.join(repo, 'src', 'index.ts'), 'export const price = 100;\n');
  git(repo, ['add', '.']);
  git(repo, ['commit', '-m', 'init']);

  // Create primary node_modules (must NEVER be cleaned!)
  fs.mkdirSync(path.join(repo, 'node_modules', 'pkg-a'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'node_modules', 'pkg-a', 'index.js'), 'module.exports = 1;\n');

  // Create two linked worktrees: one dirty (must be rescued, skipped by clean), one clean (eligible for clean)
  const wtDirty = path.join(base, 'wt-dirty');
  const wtClean = path.join(base, 'wt-clean');
  git(repo, ['worktree', 'add', '-b', 'agent/dirty', wtDirty, 'HEAD']);
  git(repo, ['worktree', 'add', '-b', 'agent/clean', wtClean, 'HEAD']);

  // Populate node_modules in both worktrees
  for (const wt of [wtDirty, wtClean]) {
    fs.mkdirSync(path.join(wt, 'node_modules', 'heavy-dep'), { recursive: true });
    fs.writeFileSync(path.join(wt, 'node_modules', 'heavy-dep', 'bundle.js'), 'x'.repeat(4096));
  }

  // Add staged, unstaged, and untracked edits to wtDirty
  fs.writeFileSync(path.join(wtDirty, 'src', 'staged.ts'), 'export const staged = true;\n');
  git(wtDirty, ['add', 'src/staged.ts']);
  fs.writeFileSync(path.join(wtDirty, 'src', 'index.ts'), 'export const price = 250;\n');
  fs.writeFileSync(path.join(wtDirty, 'notes.txt'), 'important scratch notes\n');

  // 1. Scan discovers all 3 worktrees and sorts dirty worktree first
  const scanOut = JSON.parse(execFileSync(process.execPath, [CLI, 'scan', base, '--json'], { env, encoding: 'utf8' }));
  assert.equal(scanOut.count, 3);
  assert.equal(scanOut.worktrees[0].stagedCount, 1);
  assert.equal(scanOut.worktrees[0].unstagedCount, 1);
  assert.equal(scanOut.worktrees[0].untrackedCount, 1);

  // 2. Rescue exports capsule from wtDirty, and restore replays all 3 change kinds into a fresh worktree
  const rescueDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-rescue-'));
  const rescueOut = JSON.parse(
    execFileSync(process.execPath, [CLI, 'rescue', wtDirty, '--out', rescueDir, '--json'], { env, encoding: 'utf8' }),
  );
  assert.ok(fs.existsSync(rescueOut.capsulePath));

  const wtRestored = path.join(base, 'wt-restored');
  git(repo, ['worktree', 'add', '-b', 'agent/restored', wtRestored, 'HEAD']);
  const restoreOut = JSON.parse(
    execFileSync(process.execPath, [CLI, 'restore', rescueOut.capsulePath, '--into', wtRestored, '--json'], { env, encoding: 'utf8' }),
  );
  assert.equal(restoreOut.stagedApplied, true);
  assert.equal(restoreOut.unstagedApplied, true);
  assert.deepEqual(restoreOut.untrackedRestored, ['notes.txt']);
  assert.equal(fs.readFileSync(path.join(wtRestored, 'src', 'index.ts'), 'utf8'), 'export const price = 250;\n');
  assert.equal(fs.readFileSync(path.join(wtRestored, 'src', 'staged.ts'), 'utf8'), 'export const staged = true;\n');
  assert.equal(fs.readFileSync(path.join(wtRestored, 'notes.txt'), 'utf8'), 'important scratch notes\n');

  // 3. Clean (--min-age-days 0 --yes) cleans ONLY wtClean, preserving primary repo AND dirty worktrees!
  const cleanOut = JSON.parse(
    execFileSync(process.execPath, [CLI, 'clean', base, '--min-age-days', '0', '--yes', '--json'], { env, encoding: 'utf8' }),
  );
  assert.ok(cleanOut.reclaimedBytes >= 4096);
  assert.equal(fs.existsSync(path.join(wtClean, 'node_modules')), false);
  assert.equal(fs.existsSync(path.join(repo, 'node_modules')), true);
  assert.equal(fs.existsSync(path.join(wtDirty, 'node_modules')), true);

  // 4. Import + context pack works with zero explicit project ID when run inside repo
  const ctxOut = execFileSync(process.execPath, [CLI, 'context', 'update price'], { cwd: repo, env, encoding: 'utf8' });
  assert.match(ctxOut, /price|app/i);
});
