import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStudioContext } from '../context.ts';
import { checkRead } from '../validators/read-guard.ts';
import { checkWrite } from '../validators/write-guard.ts';
import { checkRegistry } from '../validators/registry-guard.ts';

function tmpRoot(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-guards-'));
  const srcScripts = path.resolve('.opencode/scripts');
  const dstScripts = path.join(d, '.opencode', 'scripts');
  fs.mkdirSync(dstScripts, { recursive: true });
  for (const f of fs.readdirSync(srcScripts)) {
    const sp = path.join(srcScripts, f);
    if (fs.statSync(sp).isFile()) fs.copyFileSync(sp, path.join(dstScripts, f));
  }
  fs.writeFileSync(path.join(d, 'project.yaml'), 'schema_version: 1\nengine:\n  name: "Web"\n');
  return d;
}

test('read guard blocks an unbounded read of a large design doc and includes headings', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, 'design', 'gdd'), { recursive: true });
  const body = '# Big Doc\n\n## Overview\n\n' + 'word '.repeat(10000) + '\n\n## Formulas\n\nmore\n';
  fs.writeFileSync(path.join(d, 'design', 'gdd', 'big.md'), body);
  const ctx = createStudioContext(d);
  const r = checkRead(ctx, { path: path.join(d, 'design', 'gdd', 'big.md') });
  assert.ok(r.block && /big\.md/.test(r.block) && /Overview/.test(r.block) && /Formulas/.test(r.block), JSON.stringify(r));
  const bounded = checkRead(ctx, { path: 'design/gdd/big.md', offset: 1, limit: 50 });
  assert.equal(bounded.block, undefined);
});

test('read guard ignores small docs and paths outside the project', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, 'design'), { recursive: true });
  fs.writeFileSync(path.join(d, 'design', 'small.md'), '# Small\n');
  const ctx = createStudioContext(d);
  assert.equal(checkRead(ctx, { path: 'design/small.md' }).block, undefined);
  assert.equal(checkRead(ctx, { path: 'C:/elsewhere/design/big.md' }).block, undefined);
});

test('write guard warns on overwriting protected files and prototype boundaries', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, 'tests', 'helpers'), { recursive: true });
  fs.writeFileSync(path.join(d, 'tests', 'helpers', 'h.ts'), 'old\n');
  const ctx = createStudioContext(d);
  const r = checkWrite(ctx, { path: 'tests/helpers/h.ts', content: 'new\n', existed: true, tool: 'write' });
  assert.equal(r.block, undefined);
  assert.ok(r.warnings.some(w => /OVERWRITE|never overwrites|never overwrite/i.test(w)), JSON.stringify(r));

  const p = checkWrite(ctx, { path: 'prototypes/demo/game.js', content: 'console.log(1)\n', existed: false, tool: 'write' });
  assert.ok(p.warnings.some(w => /PROTOTYPE_HEADER|PROTOTYPE/.test(w)), JSON.stringify(p));
});

test('write guard allows an ordinary new file and warns for subagent writes outside the exception', () => {
  const d = tmpRoot();
  const ctx = createStudioContext(d);
  const ok = checkWrite(ctx, { path: 'docs/note.md', content: '# Note\n', existed: false, tool: 'write' });
  assert.deepEqual(ok.warnings, []);
  const sub = checkWrite(ctx, { path: 'src/main.ts', content: 'x\n', existed: false, tool: 'write', agent: 'gameplay-programmer' });
  assert.ok(sub.warnings.some(w => /AGENT_WRITE/.test(w)), JSON.stringify(sub));
});

test('registry guard warns when an entry is removed from a registry', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, 'design', 'registry'), { recursive: true });
  fs.mkdirSync(path.join(d, 'docs', 'architecture'), { recursive: true });
  fs.mkdirSync(path.join(d, 'docs', 'registry'), { recursive: true });
  const ent = fs.readFileSync(path.resolve('design/registry/entities.yaml'), 'utf8');
  fs.writeFileSync(path.join(d, 'design', 'registry', 'entities.yaml'), ent);
  const ctx = createStudioContext(d);
  const absRegistry = path.join(d, 'design', 'registry', 'entities.yaml');
  const r = checkRegistry(ctx, { path: absRegistry, newContent: ent });
  assert.deepEqual(r.warnings, []);
  const rRel = checkRegistry(ctx, { path: 'design/registry/entities.yaml', newContent: ent });
  assert.deepEqual(rRel.warnings, []);
  // remove the first entry block (from its start key to the next top-level key)
  const lines = ent.split(/\r?\n/);
  const startIdx = lines.findIndex(l => /^  [A-Za-z0-9_-]+:/.test(l));
  if (startIdx >= 0) {
    const removed = [...lines.slice(0, startIdx), ...lines.slice(startIdx + 1)].join('\n');
    const r2 = checkRegistry(ctx, { path: absRegistry, newContent: removed });
    assert.ok(r2.warnings.length > 0, 'expected a warning when an entry is removed');
  }
});
