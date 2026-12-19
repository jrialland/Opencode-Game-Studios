import test from 'node:test';
import assert from 'node:assert/strict';
import { patchTargets } from '../validators/patch.ts';

test('Add File strips diff plus prefixes into proposed content', () => {
  const out = patchTargets('*** Begin Patch\n*** Add File: assets/data/new.json\n+{"a":1}\n+{"b":2}\n*** End Patch\n', () => null);
  assert.equal(out.length, 1);
  assert.equal(out[0].path, 'assets/data/new.json');
  assert.equal(out[0].content, '{"a":1}\n{"b":2}\n');
  assert.equal(out[0].add, true);
});

test('Update File applies hunks to current content', () => {
  const current = 'line1\nold value\nline3\n';
  const patch = '*** Begin Patch\n*** Update File: project.yaml\n@@\n line1\n-old value\n+new value\n line3\n*** End Patch\n';
  const out = patchTargets(patch, () => current);
  assert.equal(out.length, 1);
  assert.equal(out[0].content, 'line1\nnew value\nline3\n');
  assert.equal(out[0].add, false);
});
