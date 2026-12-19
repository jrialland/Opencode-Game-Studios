import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStudioContext } from '../context.ts';
import { validatePush } from '../validators/push.ts';

function ctxWithHelper() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-push-'));
  fs.mkdirSync(path.join(d, '.opencode', 'scripts'), { recursive: true });
  fs.copyFileSync(
    path.resolve('.opencode/scripts/write-guard.sh'),
    path.join(d, '.opencode', 'scripts', 'write-guard.sh'),
  );
  return createStudioContext(d);
}

test('git push to a protected branch warns', () => {
  const ctx = ctxWithHelper();
  const r = validatePush(ctx, 'git push origin main');
  assert.equal(r.block, undefined);
  assert.ok(r.warnings.some(w => /protected branch/i.test(w) && /main/.test(w)), JSON.stringify(r));
});

test('git push to release/* warns, feature branch does not', () => {
  const ctx = ctxWithHelper();
  assert.ok(validatePush(ctx, 'git push origin release/1.0').warnings.some(w => /protected branch/i.test(w)));
  assert.deepEqual(validatePush(ctx, 'git push origin feature/x').warnings, []);
});

test('release actions and git tag/merge warn through write-guard.sh', () => {
  const ctx = ctxWithHelper();
  for (const cmd of ['git tag v1.0.0', 'git merge feature', 'gh release create v1.0.0', 'butler push build itch/game', 'steamcmd +run_app_build app.vdf']) {
    const r = validatePush(ctx, cmd);
    assert.ok(r.warnings.length > 0, cmd);
  }
  assert.deepEqual(validatePush(ctx, 'git tag').warnings, []);
  assert.deepEqual(validatePush(ctx, 'git merge --abort').warnings, []);
});

test('non-git and non-release commands are ignored', () => {
  const ctx = ctxWithHelper();
  assert.deepEqual(validatePush(ctx, 'npm test').warnings, []);
  assert.deepEqual(validatePush(ctx, 'git status').warnings, []);
});
