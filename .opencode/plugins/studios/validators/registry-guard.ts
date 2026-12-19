import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { GuardResult, StudioContext } from '../context.ts';
import { relPath } from '../context.ts';

export function checkRegistry(
  ctx: StudioContext,
  input: { path: string; newContent: string },
): GuardResult {
  const rel = relPath(ctx.root, input.path ?? '') ?? '';
  let kind: 'entities' | 'tr' | null = null;
  if (rel === 'design/registry/entities.yaml') kind = 'entities';
  else if (rel === 'docs/architecture/tr-registry.yaml') kind = 'tr';
  if (!kind) return { warnings: [] };
  const oldContent = ctx.readFile(rel);
  if (oldContent === null) return { warnings: [] };
  const tag = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const oldTmp = path.join(os.tmpdir(), `ogs-reg-old-${tag}.yaml`);
  const newTmp = path.join(os.tmpdir(), `ogs-reg-new-${tag}.yaml`);
  try {
    fs.writeFileSync(oldTmp, oldContent, 'utf8');
    fs.writeFileSync(newTmp, input.newContent ?? '', 'utf8');
    const res = ctx.run('.opencode/scripts/registry.sh', ['compare', kind, oldTmp, newTmp]);
    if (res.code !== 0) return { warnings: [] };
    const warnings: string[] = [];
    for (const row of res.stdout.split(/\r?\n/)) {
      if (/^(REMOVED|STATUS|LAYOUT|UNQUOTED)\t/.test(row)) warnings.push(row);
    }
    return { warnings };
  } finally {
    try {
      fs.unlinkSync(oldTmp);
    } catch {
      /* ignore */
    }
    try {
      fs.unlinkSync(newTmp);
    } catch {
      /* ignore */
    }
  }
}
