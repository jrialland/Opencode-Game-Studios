import type { GuardResult, StudioContext } from '../context.ts';
import { relPath } from '../context.ts';

export function checkRead(
  ctx: StudioContext,
  input: { path: string; offset?: number; limit?: number },
): GuardResult {
  const rel = relPath(ctx.root, input.path ?? '');
  if (!rel) return { warnings: [] };
  const bounded = input.offset !== undefined || input.limit !== undefined;
  const res = ctx.run('.opencode/scripts/read-guard.sh', [
    'check',
    rel,
    '--bounded',
    bounded ? 'yes' : 'no',
  ]);
  if (res.code !== 0) return { warnings: [] };
  const rows = res.stdout.split(/\r?\n/);
  let guard = 'on';
  let threshold = 0;
  let size = 0;
  let large = false;
  for (const row of rows) {
    const p = row.split('\t');
    if (p[0] === 'guard') guard = p[1];
    else if (p[0] === 'threshold') threshold = Number(p[1]) || 0;
    else if (p[0] === 'size') size = Number(p[1]) || 0;
    else if (p[0] === 'LARGE') large = true;
  }
  if (guard === 'off' || !large) return { warnings: [] };
  const sec = ctx.run('.opencode/scripts/read-guard.sh', ['sections', rel]);
  const headings = sec.code === 0 ? sec.stdout.trim() : '';
  const kb = (bytes: number) => (bytes / 1024).toFixed(1).replace(/\.0$/, '');
  const msg =
    `Read refused: ${rel} is ${kb(size)} KB (limit ${kb(threshold)} KB). ` +
    `Read it by section with offset and limit instead of whole.` +
    (headings ? `\nHeadings (line: heading):\n${headings}` : '');
  return { block: msg, warnings: [] };
}
