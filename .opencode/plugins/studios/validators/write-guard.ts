import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { GuardResult, StudioContext } from '../context.ts';
import { relPath } from '../context.ts';

const WARN_KINDS = new Set([
  'OVERWRITE',
  'ENUM',
  'NOT_LOCAL',
  'REVIEW_MODE',
  'PROTOTYPE_HEADER',
  'PROTOTYPE_IMPORT',
  'FREEZE',
  'AGENT_WRITE',
  'SKIPPED',
]);

export function checkWrite(
  ctx: StudioContext,
  input: {
    path: string;
    content: string;
    existed: boolean;
    tool: 'write' | 'edit' | 'patch';
    agent?: string;
  },
): GuardResult {
  const rel = relPath(ctx.root, input.path ?? '');
  if (!rel) return { warnings: [] };
  const tmp = path.join(
    os.tmpdir(),
    `ogs-write-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`,
  );
  try {
    fs.writeFileSync(tmp, input.content ?? '', 'utf8');
    const args = [
      'check',
      rel,
      tmp,
      '--tool',
      input.tool === 'write' || input.tool === 'patch' ? 'Write' : 'Edit',
      '--existed',
      input.existed ? 'yes' : 'no',
    ];
    if (input.agent) args.push('--agent', input.agent);
    const res = ctx.run('.opencode/scripts/write-guard.sh', args);
    if (res.code !== 0) return { warnings: [] };
    const warnings: string[] = [];
    for (const row of res.stdout.split(/\r?\n/)) {
      if (!row.trim()) continue;
      const cols = row.split('\t');
      const kind = cols[0];
      if (!WARN_KINDS.has(kind)) continue;
      warnings.push(row);
    }
    return { warnings };
  } finally {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
}
