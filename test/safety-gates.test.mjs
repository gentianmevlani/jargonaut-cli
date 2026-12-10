// One worktree per documented safety gate (docs/WORKTREE-CARE.md), each violating exactly that gate,
// next to a control worktree that passes every gate. `clean` must remove only the control.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CLI = path.join(path.resolve(new URL('..', import.meta.url).pathname), 'dist', 'jargonaut.mjs');
const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
  JARGONAUT_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-hub-')),
};
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const cli = (...args) => JSON.parse(execFileSync(process.execPath, [CLI, ...args, '--json'], { env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
const nm = (wt) => path.join(wt, 'node_modules');

function fixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-gates-'));
  const repo = path.join(base, 'app');
  fs.mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n');
  fs.writeFileSync(path.join(repo, 'package.json'), '{"name":"demo","version":"1.0.0"}\n');
  fs.writeFileSync(path.join(repo, 'package-lock.json'), '{"name":"demo","lockfileVersion":3,"packages":{}}\n');
  fs.writeFileSync(path.join(repo, 'index.js'), 'export const x = 1;\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-qm', 'init');
  // A branch with no lockfile, committed, so the worktree on it is clean but has nothing to rebuild from.
  git(repo, 'checkout', '-qb', 'no-lock');
  git(repo, 'rm', '-q', 'package-lock.json');
  git(repo, 'commit', '-qm', 'drop lockfile');
  git(repo, 'checkout', '-q', 'main');

  const wt = (name, branch = `wt/${name}`, from = 'main') => {
    const p = path.join(base, name);
    git(repo, 'worktree', 'add', '-q', '-b', branch, p, from);
    fs.mkdirSync(path.join(nm(p), 'dep'), { recursive: true });
    fs.writeFileSync(path.join(nm(p), 'dep', 'index.js'), 'x'.repeat(2048));
    return p;
  };
  fs.mkdirSync(path.join(nm(repo), 'dep'), { recursive: true });
  return { base, repo, wt };
}

test('clean removes node_modules only from a worktree that passes all six gates', () => {
  const { base, repo, wt } = fixture();
  const control = wt('control');
  const untracked = wt('untracked');
  fs.writeFileSync(path.join(untracked, 'scratch.txt'), 'wip\n');
  const staged = wt('staged');
  fs.writeFileSync(path.join(staged, 'new.js'), '1\n');
  git(staged, 'add', 'new.js');
  const unstaged = wt('unstaged');
  fs.appendFileSync(path.join(unstaged, 'index.js'), '// edit\n');
  const noLock = wt('nolock', 'wt/nolock', 'no-lock');
  const ops = {};
  // Git marks an in-progress operation with these files/dirs in the worktree's git dir.
  for (const marker of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'rebase-merge', 'rebase-apply']) {
    const p = wt(marker.toLowerCase());
    const target = path.join(path.resolve(p, git(p, 'rev-parse', '--git-dir')), marker);
    if (marker.startsWith('rebase')) fs.mkdirSync(target);
    else fs.writeFileSync(target, git(repo, 'rev-parse', 'HEAD') + '\n');
    ops[marker] = p;
  }

  // Dry run (no --yes) deletes nothing.
  const dry = cli('clean', base, '--min-age-days', '0');
  assert.ok(Array.isArray(dry.candidates ?? dry.results ?? dry.entries ?? []));
  for (const p of [control, untracked, staged, unstaged, noLock, ...Object.values(ops), repo]) {
    assert.equal(fs.existsSync(nm(p)), true, `dry run removed ${p}`);
  }

  cli('clean', base, '--min-age-days', '0', '--yes');
  assert.equal(fs.existsSync(nm(control)), false, 'control worktree should be cleaned');
  const kept = { primary: repo, untracked, staged, unstaged, noLock, ...ops };
  for (const [gate, p] of Object.entries(kept)) {
    assert.equal(fs.existsSync(nm(p)), true, `gate "${gate}" did not protect ${p}`);
  }
});

test('clean skips recently active worktrees under the default 7-day threshold', () => {
  const { base, wt } = fixture();
  const fresh = wt('fresh');
  cli('clean', base, '--yes');
  assert.equal(fs.existsSync(nm(fresh)), true);
});

test('rescue refuses untracked secret files unless --include-secrets; gitignored secrets never block', () => {
  const { wt } = fixture();
  const p = wt('secrets');
  fs.writeFileSync(path.join(p, 'notes.md'), 'keep me\n');
  fs.writeFileSync(path.join(p, '.env'), 'API_KEY=shh\n');

  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-caps-'));
  assert.throws(() => cli('rescue', p, '--out', out), /secret-matching/);
  assert.deepEqual(fs.readdirSync(out), [], 'a refused rescue must not leave a capsule behind');

  const withSecrets = fs.readFileSync(cli('rescue', p, '--out', out, '--include-secrets').capsulePath, 'utf8');
  assert.match(withSecrets, /notes\.md/);
  assert.match(withSecrets, /\.env/);

  fs.appendFileSync(path.join(p, '.gitignore'), '.env\n');
  const out2 = fs.mkdtempSync(path.join(os.tmpdir(), 'jargonaut-caps-'));
  const capsule = fs.readFileSync(cli('rescue', p, '--out', out2).capsulePath, 'utf8');
  assert.match(capsule, /notes\.md/);
  assert.doesNotMatch(capsule, /API_KEY=shh/);
});

test('scan reports totals in text and JSON', () => {
  const { base, wt } = fixture();
  wt('a');
  const dirty = wt('b');
  fs.writeFileSync(path.join(dirty, 'wip.txt'), 'x\n');
  const j = cli('scan', base);
  assert.equal(j.count, 3);
  assert.equal(j.dirtyCount, 1);
  assert.equal(j.totalNodeModulesBytes, j.worktrees.reduce((n, w) => n + w.nodeModulesBytes, 0));
  assert.ok(j.linkedNodeModulesBytes > 0 && j.linkedNodeModulesBytes <= j.totalNodeModulesBytes);
  const text = execFileSync(process.execPath, [CLI, 'scan', base], { env: ENV, encoding: 'utf8' });
  assert.match(text, /3 worktrees · .+ in node_modules · .+ in linked worktrees · 1 with uncommitted work/);
});
