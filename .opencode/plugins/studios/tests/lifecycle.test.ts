import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createStudioContext } from '../context.ts';
import { buildOrientation } from '../validators/orientation.ts';
import {
  archiveSession,
  extractArtifactPath,
  logAgentStart,
  logAgentStop,
  logCompaction,
} from '../validators/lifecycle.ts';

function tmpRoot(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-life-'));
  fs.writeFileSync(path.join(d, 'project.yaml'), 'schema_version: 1\nmodes:\n  rigor: minimal\n');
  return d;
}

test('orientation includes git context, review mode, active state, and fresh-project hints', () => {
  const d = tmpRoot();
  spawnSync('git', ['init', '-q'], { cwd: d });
  spawnSync('git', ['config', 'user.email', 't@example.com'], { cwd: d });
  spawnSync('git', ['config', 'user.name', 'T'], { cwd: d });
  fs.writeFileSync(path.join(d, 'README.md'), 'x\n');
  spawnSync('git', ['add', '.'], { cwd: d });
  spawnSync('git', ['commit', '-q', '-m', 'first commit'], { cwd: d });
  fs.mkdirSync(path.join(d, 'production', 'session-state'), { recursive: true });
  fs.writeFileSync(path.join(d, 'production', 'session-state', 'active.md'), 'checkpoint: task 4\n');
  const ctx = createStudioContext(d);
  const o = buildOrientation(ctx, 'sess-1');
  assert.match(o, /OpenCode Game Studios - Session Context/);
  assert.match(o, /Branch:/);
  assert.match(o, /first commit/);
  assert.match(o, /Review mode:/);
  assert.match(o, /active\.md/i);
  assert.match(o, /checkpoint: task 4/);
  assert.match(o, /\/start/);
  const after = buildOrientation(ctx, 'sess-1', { afterCompaction: true });
  assert.match(after, /checkpoint: task 4/);
});

test('orientation detects missing design docs when prototypes exist', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, 'prototypes', 'demo'), { recursive: true });
  const ctx = createStudioContext(d);
  const o = buildOrientation(ctx, 'sess-2');
  assert.match(o, /design\/game-brief\.md/);
});

test('orientation hides the active state preview when session_state is off', () => {
  const d = tmpRoot();
  fs.appendFileSync(path.join(d, 'project.yaml'), 'features:\n  session_state: off\n');
  fs.mkdirSync(path.join(d, 'production', 'session-state'), { recursive: true });
  fs.writeFileSync(path.join(d, 'production', 'session-state', 'active.md'), 'checkpoint: secret\n');
  const ctx = createStudioContext(d);
  const o = buildOrientation(ctx, 'sess-off');
  assert.doesNotMatch(o, /checkpoint: secret/);
  assert.match(o, /Review mode:/);
});

test('compaction log appends a line', () => {
  const d = tmpRoot();
  const ctx = createStudioContext(d);
  logCompaction(ctx, 'sess-9');
  const log = fs.readFileSync(path.join(d, 'production', 'session-logs', 'compaction-log.txt'), 'utf8');
  assert.match(log, /sess-9/);
  assert.match(log, /compact/i);
});

test('archiveSession tallies agent spawns and archives active.md only when changed', () => {
  const d = tmpRoot();
  fs.mkdirSync(path.join(d, 'production', 'session-logs'), { recursive: true });
  fs.mkdirSync(path.join(d, 'production', 'session-state'), { recursive: true });
  fs.writeFileSync(path.join(d, 'production', 'session-state', 'active.md'), 'state v1\n');
  const ctx = createStudioContext(d);
  logAgentStart(ctx, 'sess-a', 'qa-tester');
  logAgentStart(ctx, 'sess-a', 'qa-tester');
  logAgentStart(ctx, 'sess-other', 'writer');
  archiveSession(ctx, 'sess-a');
  const log1 = fs.readFileSync(path.join(d, 'production', 'session-logs', 'session-log.md'), 'utf8');
  assert.equal((log1.match(/state v1/g) ?? []).length, 1);
  archiveSession(ctx, 'sess-a');
  const log2 = fs.readFileSync(path.join(d, 'production', 'session-logs', 'session-log.md'), 'utf8');
  assert.equal((log2.match(/state v1/g) ?? []).length, 1);
  fs.writeFileSync(path.join(d, 'production', 'session-state', 'active.md'), 'state v2\n');
  archiveSession(ctx, 'sess-a');
  const log3 = fs.readFileSync(path.join(d, 'production', 'session-logs', 'session-log.md'), 'utf8');
  assert.equal((log3.match(/state v2/g) ?? []).length, 1);
  const cost = fs.readFileSync(path.join(d, 'production', 'session-logs', 'session-cost.md'), 'utf8');
  assert.match(cost, /2/);
  assert.match(cost, /qa-tester/);
  const audit = fs.readFileSync(path.join(d, 'production', 'session-logs', 'agent-audit.log'), 'utf8');
  assert.match(audit, /^\d{8}_\d{6} \| sess-a \| Agent invoked: qa-tester$/m);
});

test('logAgentStop warns when the return-contract artifact is missing', () => {
  const d = tmpRoot();
  const ctx = createStudioContext(d);
  const r = logAgentStop(ctx, 'sess-b', 'qa-tester', 'production/qa/missing.md');
  assert.ok(r.warnings.some(w => /missing\.md/.test(w) && /not on disk/.test(w)), JSON.stringify(r));
  fs.mkdirSync(path.join(d, 'production', 'qa'), { recursive: true });
  fs.writeFileSync(path.join(d, 'production', 'qa', 'present.md'), 'ok');
  assert.deepEqual(logAgentStop(ctx, 'sess-b', 'qa-tester', 'production/qa/present.md').warnings, []);
  assert.deepEqual(logAgentStop(ctx, 'sess-b', 'qa-tester', null).warnings, []);
});

test('extractArtifactPath reads the first user message and skips placeholders', () => {
  const msgs = [
    { info: { role: 'user' }, parts: [{ type: 'text', text: 'Write your full output to `<path>` then Write your full output to `docs/report.md`' }] },
    { info: { role: 'assistant' }, parts: [{ type: 'text', text: 'Write your full output to `wrong.md`' }] },
  ];
  assert.equal(extractArtifactPath(msgs), 'docs/report.md');
  const v2 = [
    { info: { type: 'user' }, text: 'Write your full output to `<path>` then Write your full output to `docs/v2.md`' },
    { info: { type: 'assistant' }, text: 'Write your full output to `wrong.md`' },
  ];
  assert.equal(extractArtifactPath(v2), 'docs/v2.md');
  assert.equal(extractArtifactPath([]), null);
});
