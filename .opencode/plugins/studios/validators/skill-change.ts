import type { GuardResult, StudioContext } from '../context.ts';
import { relPath } from '../context.ts';

export function checkSkillChange(root: string, filePath: string): GuardResult {
  const ctxLike = { root } as StudioContext;
  const rel = relPath(ctxLike.root, filePath ?? '');
  if (!rel) return { warnings: [] };
  const m = rel.match(/^\.opencode\/skills\/([^/]+)\//);
  if (!m) return { warnings: [] };
  return {
    warnings: [
      `Skill modified: ${m[1]}. Run /skill-test static ${m[1]} to validate structural compliance.`,
    ],
  };
}
