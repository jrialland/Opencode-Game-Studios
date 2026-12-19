import type { GuardResult, StudioContext } from '../context.ts';
import { relPath } from '../context.ts';
import { stripBom } from './util.ts';

function isDataJson(rel: string): boolean {
  return /(^|\/)(data|Data)\//.test(rel) && /\.json$/i.test(rel);
}

export function checkAssets(
  ctx: StudioContext,
  input: { path: string; content: string },
): GuardResult {
  const rel = relPath(ctx.root, input.path ?? '');
  if (!rel) return { warnings: [] };
  const warnings: string[] = [];
  let block: string | undefined;

  if (isDataJson(rel)) {
    try {
      JSON.parse(stripBom(input.content ?? ''));
    } catch {
      block = `FORMAT: ${rel} is not valid JSON - fix syntax errors before continuing`;
    }
  }

  if (rel.startsWith('assets/')) {
    const name = rel.split('/').pop() ?? '';
    if (/[A-Z\s-]/.test(name)) {
      warnings.push(`NAMING: ${rel} must be lowercase with underscores (got: ${name})`);
    }
  }
  return block ? { block, warnings } : { warnings };
}
