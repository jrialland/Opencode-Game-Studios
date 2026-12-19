import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStudioContext } from '../context.ts';
import { checkAssets } from '../validators/assets.ts';
import { checkSkillChange } from '../validators/skill-change.ts';

function tmpRoot(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-after-'));
}

test('assets guard blocks invalid JSON in data folders', () => {
  const d = tmpRoot();
  const ctx = createStudioContext(d);
  const bad = checkAssets(ctx, { path: 'assets/data/x.json', content: '{ "a": ' });
  assert.ok(bad.block && /x\.json/.test(bad.block), JSON.stringify(bad));
  const ok = checkAssets(ctx, { path: 'assets/data/x.json', content: '{"a":1}' });
  assert.equal(ok.block, undefined);
  assert.deepEqual(ok.warnings, []);
  const ignored = checkAssets(ctx, { path: 'README.md', content: '{ bad' });
  assert.equal(ignored.block, undefined);
});

test('assets guard warns Godot asset naming but not Unity/Unreal paths', () => {
  const d = tmpRoot();
  const ctx = createStudioContext(d);
  const godot = checkAssets(ctx, { path: 'assets/sprites/Bad Name.png', content: '' });
  assert.ok(godot.warnings.some(w => /NAMING/.test(w)), JSON.stringify(godot));
  const unity = checkAssets(ctx, { path: 'Assets/Sprites/Bad Name.png', content: '' });
  assert.deepEqual(unity.warnings, []);
});

test('skill-change guard warns when a skill file changes', () => {
  const d = tmpRoot();
  const r = checkSkillChange(d, '.opencode/skills/foo/SKILL.md');
  assert.ok(r.warnings.some(w => /Skill modified: foo/.test(w) && /\/skill-test static foo/.test(w)), JSON.stringify(r));
  assert.deepEqual(checkSkillChange(d, 'src/main.ts').warnings, []);
  assert.deepEqual(checkSkillChange(d, 'C:/other/.opencode/skills/x/SKILL.md').warnings, []);
});
