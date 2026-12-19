import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createStudioContext,
  resolveProjectRoot,
  relPath,
  NoticeQueue,
} from '../context.ts';

function tmpRoot(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-ctx-'));
  fs.mkdirSync(path.join(d, '.opencode'), { recursive: true });
  fs.writeFileSync(path.join(d, 'project.yaml'), 'schema_version: 1\n');
  return d;
}

test('resolveProjectRoot returns a directory holding project.yaml or .opencode', () => {
  const d = tmpRoot();
  assert.equal(resolveProjectRoot(d), path.resolve(d));
});

test('relPath normalizes project paths and rejects paths outside the root', () => {
  const root = path.resolve('C:/work/game');
  assert.equal(relPath(root, 'C:\\work\\game\\design\\gdd\\a.md'), 'design/gdd/a.md');
  assert.equal(relPath(root, 'C:/work/game/assets/data/x.json'), 'assets/data/x.json');
  assert.equal(relPath(root, 'design/gdd/a.md'), 'design/gdd/a.md');
  assert.equal(relPath(root, 'C:/work/game/../other/x.md'), null);
  assert.equal(relPath(root, 'C:/work/other/x.md'), null);
  assert.equal(relPath(root, 'D:/x.md'), null);
});

test('NoticeQueue keeps notices per session and drains them once', () => {
  const q = new NoticeQueue();
  q.push('s1', 'one');
  q.push('s1', 'two');
  q.push('s2', 'other');
  assert.deepEqual(q.drain('s1'), ['one', 'two']);
  assert.deepEqual(q.drain('s1'), []);
  assert.deepEqual(q.drain('s2'), ['other']);
});

test('StudioContext.run executes a repo helper script from the project root', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, '.opencode', 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(d, '.opencode', 'scripts', 'echo.sh'), '#!/usr/bin/env bash\necho "arg:$1"\ncat\n');
  const ctx = createStudioContext(d);
  const res = ctx.run('.opencode/scripts/echo.sh', ['hello'], 'stdin-text');
  assert.equal(res.code, 0);
  assert.match(res.stdout, /arg:hello/);
  assert.match(res.stdout, /stdin-text/);
});

test('StudioContext.readFile resolves project-relative paths', () => {
  const d = tmpRoot();
  fs.writeFileSync(path.join(d, 'note.txt'), 'hi');
  const ctx = createStudioContext(d);
  assert.equal(ctx.readFile('note.txt'), 'hi');
  assert.equal(ctx.readFile('missing.txt'), null);
  assert.equal(ctx.exists('note.txt'), true);
});
