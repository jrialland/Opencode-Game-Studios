import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createStudioContext } from '../context.ts';
import { commandSegments, validateCommit } from '../validators/commit.ts';

function git(cwd: string, args: string[]) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
}

function repo(workflow = 'standard'): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-git-'));
  git(d, ['init', '-q']);
  git(d, ['config', 'user.email', 't@example.com']);
  git(d, ['config', 'user.name', 'T']);
  fs.writeFileSync(path.join(d, 'project.yaml'), `schema_version: 1\nengine:\n  name: "Web"\nmodes:\n  workflow: ${workflow}\n`);
  fs.mkdirSync(path.join(d, 'src', 'gameplay'), { recursive: true });
  fs.writeFileSync(path.join(d, 'README.md'), 'x\n');
  git(d, ['add', '.']);
  git(d, ['commit', '-q', '-m', 'init']);
  return d;
}

test('commandSegments splits chained commands, respects quotes and continuations', () => {
  assert.deepEqual(commandSegments('git status && git commit -m "a && b"'), ['git status', 'git commit -m "a && b"']);
  assert.deepEqual(commandSegments('git \\\ncommit -m x; echo done'), ['git commit -m x', 'echo done']);
});

test('non-commit shell commands are ignored', () => {
  const d = repo();
  const ctx = createStudioContext(d);
  for (const cmd of ['git status', 'echo "git commit -m x"', 'grep -n "git commit" src/gameplay/a.ts']) {
    const r = validateCommit(ctx, cmd);
    assert.equal(r.block, undefined, cmd);
    assert.deepEqual(r.warnings, [], cmd);
  }
});

test('staged invalid JSON data file blocks the commit', () => {
  const d = repo();
  fs.mkdirSync(path.join(d, 'assets', 'data'), { recursive: true });
  fs.writeFileSync(path.join(d, 'assets', 'data', 'broken.json'), '{ "a": 1, ');
  git(d, ['add', 'assets/data/broken.json']);
  const ctx = createStudioContext(d);
  const r = validateCommit(ctx, 'git commit -m "data"');
  assert.ok(r.block && /broken\.json/.test(r.block) && /not valid JSON/.test(r.block), JSON.stringify(r));
});

test('staged valid JSON and code warnings do not block', () => {
  const d = repo();
  fs.mkdirSync(path.join(d, 'assets', 'data'), { recursive: true });
  fs.writeFileSync(path.join(d, 'assets', 'data', 'ok.json'), '{"a":1}\n');
  fs.writeFileSync(path.join(d, 'src', 'gameplay', 'player.ts'), 'const speed = 5;\n// TODO: tune\n');
  git(d, ['add', 'assets/data/ok.json', 'src/gameplay/player.ts']);
  const ctx = createStudioContext(d);
  const r = validateCommit(ctx, 'git commit -m "feature"');
  assert.equal(r.block, undefined);
  assert.ok(r.warnings.some(w => /hardcoded gameplay values/.test(w) && /player\.ts/.test(w)), JSON.stringify(r));
  assert.ok(r.warnings.some(w => /TODO\/FIXME without owner/.test(w) && /player\.ts/.test(w)), JSON.stringify(r));
});

test('owned TODO and data-driven values produce no code warnings', () => {
  const d = repo();
  fs.writeFileSync(path.join(d, 'src', 'gameplay', 'good.ts'), 'const speed = SPEED;\n// TODO(designer): tune\n');
  git(d, ['add', 'src/gameplay/good.ts']);
  const ctx = createStudioContext(d);
  const r = validateCommit(ctx, 'git commit -m "good"');
  assert.equal(r.block, undefined);
  assert.deepEqual(r.warnings, []);
});

test('staged GDD missing required sections warns under standard workflow', () => {
  const d = repo('standard');
  fs.mkdirSync(path.join(d, 'design', 'gdd'), { recursive: true });
  fs.writeFileSync(path.join(d, 'design', 'gdd', 'combat.md'), '# Combat\n\n## Overview\n\nOnly overview.\n');
  git(d, ['add', 'design/gdd/combat.md']);
  const ctx = createStudioContext(d);
  const r = validateCommit(ctx, 'git commit -m "gdd"');
  assert.equal(r.block, undefined);
  assert.ok(r.warnings.some(w => /missing/i.test(w) && /combat\.md/.test(w) && /Detailed Rules/i.test(w)), JSON.stringify(r));
});

test('git commit in another repository via cd is skipped', () => {
  const d = repo();
  const other = repo();
  const ctx = createStudioContext(d);
  const r = validateCommit(ctx, `cd ${other} && git commit -m "other"`);
  assert.equal(r.block, undefined);
  assert.deepEqual(r.warnings, []);
});
